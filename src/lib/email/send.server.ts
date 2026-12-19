/** Server-only SMTP over implicit TLS; no HTTP mail providers or fallback. */
import { createHash, randomUUID } from "node:crypto";
import { connect as tlsConnect, type ConnectionOptions, type TLSSocket } from "node:tls";
import { StringDecoder } from "node:string_decoder";
import { COMPANY } from "@/lib/company";

export type EmailEventType = "internal_notification" | "customer_acknowledgment" | "customer_reply" | "ai_draft" | "manual_reply";
export type EmailProvider = "smtp";
export interface SendResult { status: "sent" | "failed" | "unknown"; provider?: EmailProvider; providerMessageId?: string; errorCode?: string; errorSummary?: string; }
interface MissionEmail { to: string; subject: string; html: string; text: string; idempotencyKey: string; label: EmailEventType; }

export interface SmtpTransportDependencies {
  connect?: (options: ConnectionOptions) => TLSSocket;
  createLines?: (socket: TLSSocket) => AsyncIterable<string>;
}

const TIMEOUT_MS = 10_000;
const SMTP_REPLY_MAX_BYTES = 512;
const SMTP_REPLY_MAX_LINES = 100;
const EMAIL_RE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
const env = (name: string) => process.env[name]?.trim() || null;
const safeHeader = (value: string) => { if (/[\r\n]/.test(value)) throw new Error("smtp_invalid_header"); return value; };
const b64 = (value: string) => Buffer.from(value, "utf8").toString("base64").replace(/.{1,76}/g, "$&\r\n").trimEnd();

/** Read CRLF-delimited SMTP lines while enforcing the RFC 5321 512-octet line bound. */
export async function* readSmtpLines(socket: TLSSocket): AsyncGenerator<string> {
  const decoder = new StringDecoder("utf8");
  let pending = "";
  for await (const chunk of socket) {
    let remaining = decoder.write(Buffer.from(chunk as Uint8Array));
    while (remaining.length) {
      const newline = remaining.indexOf("\n");
      if (newline < 0) {
        pending += remaining;
        const missingBytes = pending.endsWith("\r") ? 1 : 2;
        if (Buffer.byteLength(pending, "utf8") + missingBytes > SMTP_REPLY_MAX_BYTES) {
          throw new Error("smtp_response_line_too_long");
        }
        break;
      }
      pending += remaining.slice(0, newline);
      if (!pending.endsWith("\r")) throw new Error("smtp_invalid_line_ending");
      const line = pending.slice(0, -1);
      if (Buffer.byteLength(line, "utf8") + 2 > SMTP_REPLY_MAX_BYTES) {
        throw new Error("smtp_response_line_too_long");
      }
      yield line;
      pending = "";
      remaining = remaining.slice(newline + 1);
    }
  }
  pending += decoder.end();
  if (pending.length) throw new Error("smtp_invalid_response");
}

async function reply(lines: AsyncIterator<string>, expected: number): Promise<string[]> {
  const result: string[] = [];
  let responseCode: string | undefined;
  while (true) {
    if (result.length >= SMTP_REPLY_MAX_LINES) throw new Error("smtp_response_too_many_lines");
    const item = await lines.next();
    if (item.done || !/^\d{3}[ -]/.test(item.value)) throw new Error("smtp_invalid_response");
    if (Buffer.byteLength(item.value, "utf8") + 2 > SMTP_REPLY_MAX_BYTES) {
      throw new Error("smtp_response_line_too_long");
    }
    const lineCode = item.value.slice(0, 3);
    if (responseCode && lineCode !== responseCode) throw new Error("smtp_invalid_multiline_response");
    responseCode = responseCode ?? lineCode;
    result.push(item.value);
    if (item.value[3] === " ") break;
  }
  const code = Number(responseCode);
  if (code !== expected) throw new Error("smtp_rejected_" + code);
  return result;
}

function mime(input: MissionEmail, from: string, messageId: string): string {
  const boundary = "drone-air-" + randomUUID();
  const subject = "=?UTF-8?B?" + Buffer.from(safeHeader(input.subject)).toString("base64") + "?=";
  return [
    "From: " + safeHeader(from), "To: " + safeHeader(input.to),
    "Reply-To: " + safeHeader(COMPANY.email), "Subject: " + subject,
    "Message-ID: <" + messageId + "@drone-air.ca>", "MIME-Version: 1.0",
    "Content-Type: multipart/alternative; boundary=\"" + boundary + "\"", "",
    "--" + boundary, 'Content-Type: text/plain; charset="UTF-8"', "Content-Transfer-Encoding: base64", "", b64(input.text),
    "--" + boundary, 'Content-Type: text/html; charset="UTF-8"', "Content-Transfer-Encoding: base64", "", b64(input.html),
    "--" + boundary + "--", "",
  ].join("\r\n").replace(/(^|\r\n)\./g, "$1..");
}

async function sendSmtp(input: MissionEmail, dependencies: SmtpTransportDependencies = {}): Promise<SendResult> {
  const host = env("SMTP_HOST"), user = env("SMTP_USER"), password = env("SMTP_PASSWORD"), from = env("SMTP_FROM");
  const port = Number(env("SMTP_PORT") ?? "465");
  if (!host || !user || !password || !from || port !== 465)
    return { status: "failed", provider: "smtp", errorCode: "smtp_not_configured", errorSummary: "SMTP disabled: configure SMTP_HOST, SMTP_PORT=465, SMTP_USER, SMTP_PASSWORD and SMTP_FROM as runtime secrets." };
  if (!EMAIL_RE.test(input.to) || !EMAIL_RE.test(from) || /[\r\n]/.test(host))
    return { status: "failed", provider: "smtp", errorCode: "smtp_invalid_address", errorSummary: "SMTP sender or recipient configuration is invalid." };

  let socket: TLSSocket | undefined;
  let deadline: ReturnType<typeof setTimeout> | undefined;
  let dataSubmitted = false;
  let dataAccepted = false;
  try {
    const connect = dependencies.connect ?? tlsConnect;
    const createLines = dependencies.createLines ?? readSmtpLines;
    socket = connect({ host, port, servername: host, rejectUnauthorized: true, minVersion: "TLSv1.2" });
    deadline = setTimeout(() => socket?.destroy(new Error("smtp_timeout")), TIMEOUT_MS);
    socket.setTimeout(TIMEOUT_MS, () => socket?.destroy(new Error("smtp_timeout")));
    await new Promise<void>((resolve, reject) => { socket?.once("secureConnect", resolve); socket?.once("error", reject); });
    const it = createLines(socket)[Symbol.asyncIterator]();
    const cmd = async (command: string, code: number) => { socket?.write(command + "\r\n"); return reply(it, code); };

    await reply(it, 220);
    await cmd("EHLO " + host, 250);
    await cmd("AUTH LOGIN", 334);
    await cmd(Buffer.from(user).toString("base64"), 334);
    await cmd(Buffer.from(password).toString("base64"), 235);
    await cmd("MAIL FROM:<" + from + ">", 250);
    await cmd("RCPT TO:<" + input.to + ">", 250);
    await cmd("DATA", 354);

    const id = createHash("sha256").update(input.idempotencyKey).digest("hex");
    // From this point onward, a transport failure is ambiguous unless the server
    // returns an explicit rejection. Never retry an ambiguous DATA submission.
    dataSubmitted = true;
    socket.write(mime(input, from, id) + "\r\n.\r\n");
    const accepted = await reply(it, 250);
    dataAccepted = true;
    try { await cmd("QUIT", 221); } catch { /* the server already accepted DATA */ }
    return { status: "sent", provider: "smtp", providerMessageId: accepted.at(-1)?.slice(4, 200) || id };
  } catch (error) {
    const message = error instanceof Error ? error.message : "smtp_transport_error";
    if (dataSubmitted && !dataAccepted && !/^smtp_rejected_\d{3}$/.test(message)) {
      return {
        status: "unknown",
        provider: "smtp",
        errorCode: "smtp_delivery_unknown",
        errorSummary: "SMTP DATA was submitted, but final server acceptance could not be confirmed. Do not retry automatically.",
      };
    }
    return {
      status: "failed",
      provider: "smtp",
      errorCode: message.startsWith("smtp_") ? message.slice(0, 80) : "smtp_transport_error",
      errorSummary: message.startsWith("smtp_") ? message.slice(0, 240) : "SMTP TLS connection or delivery failed.",
    };
  } finally {
    if (deadline) clearTimeout(deadline);
    socket?.end();
    socket?.destroy();
  }
}

/** Called after durable mission persistence; SMTP failure never discards a mission. */
export async function sendMissionEmail(input: MissionEmail, dependencies?: SmtpTransportDependencies): Promise<SendResult> {
  return sendSmtp(input, dependencies);
}
