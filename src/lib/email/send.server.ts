/** Server-only SMTP over implicit TLS; no HTTP mail providers or fallback. */
import { createHash, randomUUID } from "node:crypto";
import { connect as tlsConnect, type TLSSocket } from "node:tls";
import { createInterface } from "node:readline";
import { COMPANY } from "@/lib/company";

export type EmailEventType = "internal_notification" | "customer_acknowledgment" | "customer_reply" | "ai_draft" | "manual_reply";
export type EmailProvider = "smtp";
export interface SendResult { status: "sent" | "failed"; provider?: EmailProvider; providerMessageId?: string; errorCode?: string; errorSummary?: string; }
interface MissionEmail { to: string; subject: string; html: string; text: string; idempotencyKey: string; label: EmailEventType; }
const TIMEOUT_MS = 10_000;
const EMAIL_RE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
const env = (name: string) => process.env[name]?.trim() || null;
const safeHeader = (value: string) => { if (/[\r\n]/.test(value)) throw new Error("smtp_invalid_header"); return value; };
const b64 = (value: string) => Buffer.from(value, "utf8").toString("base64").replace(/.{1,76}/g, "$&\r\n").trimEnd();
async function reply(lines: AsyncIterator<string>, expected: number): Promise<string[]> {
  const result: string[] = [];
  while (true) {
    const item = await lines.next();
    if (item.done || !/^\d{3}[ -]/.test(item.value)) throw new Error("smtp_invalid_response");
    result.push(item.value);
    if (item.value[3] === " ") break;
  }
  const code = Number(result.at(-1)?.slice(0, 3));
  if (code !== expected) throw new Error(`smtp_rejected_${code}`);
  return result;
}
function mime(input: MissionEmail, from: string, messageId: string): string {
  const boundary = `drone-air-${randomUUID()}`;
  const subject = `=?UTF-8?B?${Buffer.from(safeHeader(input.subject)).toString("base64")}?=`;
  return [
    `From: ${safeHeader(from)}`, `To: ${safeHeader(input.to)}`,
    `Reply-To: ${safeHeader(COMPANY.email)}`, `Subject: ${subject}`,
    `Message-ID: <${messageId}@drone-air.ca>`, "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`, "",
    `--${boundary}`, 'Content-Type: text/plain; charset="UTF-8"', "Content-Transfer-Encoding: base64", "", b64(input.text),
    `--${boundary}`, 'Content-Type: text/html; charset="UTF-8"', "Content-Transfer-Encoding: base64", "", b64(input.html),
    `--${boundary}--`, "",
  ].join("\r\n").replace(/(^|\r\n)\./g, "$1..");
}
async function sendSmtp(input: MissionEmail): Promise<SendResult> {
  const host=env("SMTP_HOST"), user=env("SMTP_USER"), password=env("SMTP_PASSWORD"), from=env("SMTP_FROM");
  const port=Number(env("SMTP_PORT") ?? "465");
  if (!host || !user || !password || !from || port !== 465)
    return {status:"failed",provider:"smtp",errorCode:"smtp_not_configured",errorSummary:"SMTP disabled: configure SMTP_HOST, SMTP_PORT=465, SMTP_USER, SMTP_PASSWORD and SMTP_FROM as runtime secrets."};
  if (!EMAIL_RE.test(input.to) || !EMAIL_RE.test(from) || /[\r\n]/.test(host))
    return {status:"failed",provider:"smtp",errorCode:"smtp_invalid_address",errorSummary:"SMTP sender or recipient configuration is invalid."};
  let socket: TLSSocket | undefined, reader: ReturnType<typeof createInterface> | undefined;
  let deadline: ReturnType<typeof setTimeout> | undefined;
  try {
    socket=tlsConnect({host,port,servername:host,rejectUnauthorized:true,minVersion:"TLSv1.2"});
    deadline = setTimeout(() => socket?.destroy(new Error("smtp_timeout")), TIMEOUT_MS);
    socket.setTimeout(TIMEOUT_MS,()=>socket?.destroy(new Error("smtp_timeout")));
    await new Promise<void>((resolve,reject)=>{socket?.once("secureConnect",resolve);socket?.once("error",reject);});
    reader=createInterface({input:socket,crlfDelay:Infinity});
    const it=reader[Symbol.asyncIterator]();
    const cmd=async(command:string,code:number)=>{socket?.write(command+"\r\n");return reply(it,code);};
    await reply(it,220); await cmd("EHLO "+host,250); await cmd("AUTH LOGIN",334);
    await cmd(Buffer.from(user).toString("base64"),334); await cmd(Buffer.from(password).toString("base64"),235);
    await cmd("MAIL FROM:<"+from+">",250); await cmd("RCPT TO:<"+input.to+">",250); await cmd("DATA",354);
    const id=createHash("sha256").update(input.idempotencyKey).digest("hex");
    socket.write(mime(input,from,id)+"\r\n.\r\n");
    const accepted=await reply(it,250);
    try { await cmd("QUIT",221); } catch { /* server already accepted DATA */ }
    return {status:"sent",provider:"smtp",providerMessageId:accepted.at(-1)?.slice(4,200)||id};
  } catch(error) {
    const message=error instanceof Error?error.message:"smtp_transport_error";
    // No retry: a lost final SMTP response after DATA is ambiguous and retrying may duplicate mail.
    return {status:"failed",provider:"smtp",errorCode:message.startsWith("smtp_")?message.slice(0,80):"smtp_transport_error",errorSummary:message.startsWith("smtp_")?message.slice(0,240):"SMTP TLS connection or delivery failed."};
  } finally { if (deadline) clearTimeout(deadline); reader?.close(); socket?.end(); socket?.destroy(); }
}
/** Called after durable mission persistence; SMTP failure never discards a mission. */
export async function sendMissionEmail(input: MissionEmail): Promise<SendResult> { return sendSmtp(input); }
