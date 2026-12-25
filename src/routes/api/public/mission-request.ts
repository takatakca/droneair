import { createFileRoute } from "@tanstack/react-router";
import { createHash, randomUUID } from "crypto";
import { z } from "zod";

import {
  EMAIL_RE,
  LIMITS,
  MAX_ATTACHMENT_BYTES,
  MIN_FILL_MS,
  extensionFor,
  isAllowedAttachment,
  isValidDesiredDate,
  matchesAttachmentSignature,
} from "@/lib/mission-request";
import { triageMissionRequest } from "@/lib/ai/mission-ai.server";
import { sendMissionEmail, type EmailEventType } from "@/lib/email/send.server";
import { customerAcknowledgment, internalNotification, type MissionEmailData } from "@/lib/email/templates.server";
import { attemptNotification, persistMissionJournal } from "@/lib/mission-journal";
import { COMPANY } from "@/lib/company";

const BUCKET = "mission-attachments";
const RATE_WINDOW_MINUTES = 10;
const RATE_MAX_PER_WINDOW = 3;
const ATTACHMENT_LINK_TTL_SECONDS = 60 * 60 * 24 * 7;

const schema = z.object({
  name: z.string().trim().min(1).max(LIMITS.name),
  company: z.string().trim().max(LIMITS.company).optional().default(""),
  email: z.string().trim().max(LIMITS.email).regex(EMAIL_RE),
  phone: z.string().trim().min(1).max(LIMITS.telephone),
  preferredLanguage: z.enum(["fr", "en"]).default("fr"),
  location: z.string().trim().min(1).max(LIMITS.location),
  service: z.string().trim().min(1).max(LIMITS.service),
  area: z.string().trim().max(LIMITS.area).optional().default(""),
  date: z.string().trim().max(24).refine(isValidDesiredDate).optional().default(""),
  message: z.string().trim().min(1).max(LIMITS.description),
  consent: z.literal("on"),
  sourcePage: z.string().trim().max(200).optional().default("/contact"),
  honeypot: z.string().max(200).optional().default(""),
  elapsedMs: z.coerce.number().int().nonnegative().max(86_400_000).optional().default(MIN_FILL_MS),
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

function fingerprint(request: Request): string {
  const ip =
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown";
  return createHash("sha256").update(`${ip}|${request.headers.get("user-agent") ?? ""}`).digest("hex");
}

export const Route = createFileRoute("/api/public/mission-request")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { readBoundedMissionForm, MissionBodyTooLargeError } = await import("@/lib/mission-body.server");
        let form: FormData;
        try {
          form = await readBoundedMissionForm(request);
        } catch (error) {
          if (error instanceof MissionBodyTooLargeError) {
            return json({ ok: false, error: "attachment_size" }, 413);
          }
          return json({ ok: false, error: "invalid_request" }, 400);
        }

        const raw = Object.fromEntries(
          Array.from(form.entries()).filter(([, v]) => typeof v === "string"),
        );
        const parsed = schema.safeParse(raw);
        if (!parsed.success) return json({ ok: false, error: "invalid_input" }, 400);
        const data = parsed.data;

        const ipHash = fingerprint(request);
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        // Never store honeypot submissions, but return a generic success so
        // spam automation does not learn which field exposed it.
        if (data.honeypot.trim()) return json({ ok: true, emailSent: false });
        const suspicious = data.elapsedMs < MIN_FILL_MS;

        const since = new Date(Date.now() - RATE_WINDOW_MINUTES * 60_000).toISOString();
        // Apply throttling even to submissions marked suspicious.
        // If the database cannot enforce the limit, fail closed.
        const { count, error: rateError } = await supabaseAdmin
          .from("mission_requests")
          .select("id", { count: "exact", head: true })
          .eq("ip_hash", ipHash)
          .gte("created_at", since);
        if (rateError || count === null) {
          console.error("mission rate limit lookup failed", rateError?.message ?? "missing count");
          return json({ ok: false, error: "temporarily_unavailable" }, 503);
        }
        if (count >= RATE_MAX_PER_WINDOW) {
          return json({ ok: false, error: "rate_limited" }, 429);
        }

        if (!suspicious) {
          // Prevent double submissions without exposing an existing lead ID to
          // anyone who happens to know a customer's email and message.
          const { data: dupes, error: duplicateError } = await supabaseAdmin
            .from("mission_requests")
            .select("id")
            .eq("email", data.email.toLowerCase())
            .eq("description", data.message)
            .gte("created_at", since)
            .limit(1);
          if (duplicateError) {
            console.error("mission deduplication lookup failed", duplicateError.message);
            return json({ ok: false, error: "temporarily_unavailable" }, 503);
          }
          if (dupes && dupes.length > 0) {
            return json({ ok: true, duplicate: true, emailSent: false });
          }
        }

        // Attachment: validated server-side, stored under a generated name.
        let attachmentPath: string | null = null;
        const file = form.get("attachment");
        if (!suspicious && file instanceof File && file.size > 0) {
          if (!isAllowedAttachment(file.type)) {
            return json({ ok: false, error: "attachment_type" }, 400);
          }
          if (file.size > MAX_ATTACHMENT_BYTES) {
            return json({ ok: false, error: "attachment_size" }, 400);
          }
          const bytes = new Uint8Array(await file.arrayBuffer());
          if (!matchesAttachmentSignature(file.type, bytes)) {
            return json({ ok: false, error: "attachment_type" }, 400);
          }
          const path = `${new Date().toISOString().slice(0, 10)}/${randomUUID()}.${extensionFor(file.type)}`;
          const { error: uploadError } = await supabaseAdmin.storage
            .from(BUCKET)
            .upload(path, bytes, {
              contentType: file.type,
              upsert: false,
            });
          if (uploadError) {
            console.error("mission attachment upload failed", uploadError.message);
            return json({ ok: false, error: "attachment_failed" }, 502);
          }
          attachmentPath = path;
        }

        const { data: inserted, error } = await supabaseAdmin
          .from("mission_requests")
          .insert({
            name: data.name,
            company: data.company || null,
            email: data.email.toLowerCase(),
            telephone: data.phone,
            preferred_language: data.preferredLanguage,
            project_location: data.location,
            service_type: data.service,
            approximate_area: data.area || null,
            desired_date: data.date || null,
            description: data.message,
            attachment_url: attachmentPath,
            consent: true,
            submission_status: suspicious ? "spam" : "new",
            source_page: data.sourcePage,
            ip_hash: ipHash,
          })
          .select("id")
          .single();

        if (error || !inserted) {
          console.error("mission request insert failed", error?.message ?? "missing row");
          // Do not leave unreferenced private attachments after a failed insert.
          if (attachmentPath) {
            const { error: cleanupError } = await supabaseAdmin.storage
              .from(BUCKET)
              .remove([attachmentPath]);
            if (cleanupError) console.error("mission attachment cleanup failed", cleanupError.message);
          }
          return json({ ok: false, error: "store_failed" }, 500);
        }

        // Spam-classified rows are stored only: no email, no AI processing.
        if (suspicious) {
          return json({ ok: true, id: inserted.id, emailSent: false });
        }

        type EventRow = {
          mission_request_id: string;
          event_type: EmailEventType;
          recipient: string;
          provider: string | null;
          status: string;
          provider_message_id?: string;
          error_code?: string;
          error_summary?: string;
        };
        const events: EventRow[] = [];

        // 1. Assisted triage (never blocks storage; failure means human review).
        const triage = await attemptNotification(() => triageMissionRequest({
          name: data.name,
          company: data.company || null,
          preferredLanguage: data.preferredLanguage,
          location: data.location,
          service: data.service,
          area: data.area || null,
          desiredDate: data.date || null,
          description: data.message,
        }), { leadPriority: "normal", leadType: "other", summary: "", followUpQuestions: [], customerParagraph: null, humanReviewRequired: true, ok: false });

        // 2. Time-limited signed link so the attachment is never emailed as a file.
        let attachmentLink: string | null = null;
        if (attachmentPath) {
          const path = attachmentPath;
          attachmentLink = await attemptNotification(async () => {
            const { data: signed, error } = await supabaseAdmin.storage
              .from(BUCKET).createSignedUrl(path, ATTACHMENT_LINK_TTL_SECONDS);
            return error ? null : signed?.signedUrl ?? null;
          }, null);
        }

        const emailData: MissionEmailData = {
          id: inserted.id,
          createdAt: new Date().toISOString(),
          name: data.name,
          company: data.company || null,
          email: data.email.toLowerCase(),
          telephone: data.phone,
          preferredLanguage: data.preferredLanguage,
          location: data.location,
          service: data.service,
          area: data.area || null,
          desiredDate: data.date || null,
          description: data.message,
          hasAttachment: Boolean(attachmentPath),
          attachmentLink,
          status: "new",
          sourcePage: data.sourcePage,
          leadPriority: triage.leadPriority,
          leadType: triage.leadType,
          aiSummary: triage.summary || null,
          aiQuestions: triage.followUpQuestions,
        };

        // 3. Internal notification to DRONE AIR.
        const internal = internalNotification(emailData);
        const internalResult = await attemptNotification(() => sendMissionEmail({
          to: COMPANY.email,
          subject: internal.subject,
          html: internal.html,
          text: internal.text,
          idempotencyKey: `mission-internal-${inserted.id}`,
          label: "internal_notification",
        }), { status: "unknown", errorCode: "transport_outcome_unknown" });
        events.push({
          mission_request_id: inserted.id,
          event_type: "internal_notification",
          recipient: COMPANY.email,
          provider: internalResult.provider ?? null,
          status: internalResult.status,
          ...(internalResult.providerMessageId ? { provider_message_id: internalResult.providerMessageId } : {}),
          ...(internalResult.errorCode ? { error_code: internalResult.errorCode } : {}),
          ...(internalResult.errorSummary ? { error_summary: internalResult.errorSummary } : {}),
        });

        // 4. Customer acknowledgment in the requester's language.
        const ack = customerAcknowledgment(emailData, triage.customerParagraph);
        const ackResult = await attemptNotification(() => sendMissionEmail({
          to: emailData.email,
          subject: ack.subject,
          html: ack.html,
          text: ack.text,
          idempotencyKey: `mission-ack-${inserted.id}`,
          label: "customer_acknowledgment",
        }), { status: "unknown", errorCode: "transport_outcome_unknown" });
        events.push({
          mission_request_id: inserted.id,
          event_type: "customer_acknowledgment",
          recipient: emailData.email,
          provider: ackResult.provider ?? null,
          status: ackResult.status,
          ...(ackResult.providerMessageId ? { provider_message_id: ackResult.providerMessageId } : {}),
          ...(ackResult.errorCode ? { error_code: ackResult.errorCode } : {}),
          ...(ackResult.errorSummary ? { error_summary: ackResult.errorSummary } : {}),
        });

        const journalComplete = await persistMissionJournal(inserted.id,
          () => supabaseAdmin.from("mission_email_events").insert(events),
          () => supabaseAdmin
          .from("mission_requests")
          .update({
            lead_priority: triage.leadPriority,
            lead_type: triage.leadType,
            ai_summary: triage.summary || null,
            ai_follow_up_questions: triage.followUpQuestions,
            ai_response_status: triage.ok ? "sent" : "human_review",
            ai_draft_reply: triage.customerParagraph,
            ai_draft_created_at: triage.ok ? new Date().toISOString() : null,
            human_review_required: true,
            email_notification_status: internalResult.status,
            customer_ack_status: ackResult.status,
            email_attempts: 1,
          })
          .eq("id", inserted.id)
          .select("id")
          .maybeSingle());
        if (!journalComplete) console.error("mission notification journal incomplete; manual reconciliation required");

        // Storage already succeeded: a delivery failure must not lose the lead.
        return json({
          ok: true,
          id: inserted.id,
          emailSent: internalResult.status === "sent",
          acknowledgmentStatus: ackResult.status,
          acknowledgmentSent: ackResult.status === "sent",
          journalComplete,
        });
      },
    },
  },
});
