import { afterAll, test } from "bun:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { readFileSync } from "node:fs";
import { Readable } from "node:stream";
import type { ConnectionOptions, TLSSocket } from "node:tls";
import { readSmtpLines, sendMissionEmail, type SmtpTransportDependencies } from "../src/lib/email/send.server";

const sender = readFileSync(new URL("../src/lib/email/send.server.ts", import.meta.url), "utf8");
const envFile = readFileSync(new URL("../.env.example", import.meta.url), "utf8");
const preflight = readFileSync(new URL("../scripts/postgres-migration/preflight.sh", import.meta.url), "utf8");

const smtpKeys = ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASSWORD", "SMTP_FROM"] as const;
const originalEnv = new Map(smtpKeys.map((key) => [key, process.env[key]]));
process.env.SMTP_HOST = "smtp.example.test";
process.env.SMTP_PORT = "465";
process.env.SMTP_USER = "ci-user";
process.env.SMTP_PASSWORD = "ci-password";
process.env.SMTP_FROM = "info@drone-air.ca";

afterAll(() => {
  for (const key of smtpKeys) {
    const value = originalEnv.get(key);
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

interface Scenario {
  greeting?: string;
  ehloLines?: string[];
  rejectAt?: "auth" | "rcpt";
  dataResponse?: string;
  disconnectAfterData?: boolean;
  quitFailure?: boolean;
}

class LineQueue implements AsyncIterable<string>, AsyncIterator<string> {
  private readonly values: string[] = [];
  private readonly waiters: Array<{
    resolve: (value: IteratorResult<string>) => void;
    reject: (error: Error) => void;
  }> = [];
  private failure: Error | null = null;

  push(...lines: string[]) {
    for (const line of lines) {
      const waiter = this.waiters.shift();
      if (waiter) waiter.resolve({ done: false, value: line });
      else this.values.push(line);
    }
  }

  fail(error: Error) {
    if (this.failure) return;
    this.failure = error;
    while (this.waiters.length) this.waiters.shift()?.reject(error);
  }

  next(): Promise<IteratorResult<string>> {
    if (this.values.length) return Promise.resolve({ done: false, value: this.values.shift()! });
    if (this.failure) return Promise.reject(this.failure);
    return new Promise((resolve, reject) => this.waiters.push({ resolve, reject }));
  }

  [Symbol.asyncIterator](): AsyncIterator<string> {
    return this;
  }
}

class FakeSocket extends EventEmitter {
  queue?: LineQueue;
  readonly commands: string[] = [];
  readonly messageWrites: string[] = [];
  private credentialStep = 0;

  constructor(private readonly scenario: Scenario) {
    super();
    queueMicrotask(() => this.emit("secureConnect"));
  }

  attach(queue: LineQueue) {
    this.queue = queue;
    queue.push(this.scenario.greeting ?? "220 smtp.example.test ESMTP");
  }

  setTimeout(_timeout: number, _callback?: () => void) {
    return this;
  }

  write(chunk: string | Uint8Array) {
    const value = typeof chunk === "string" ? chunk : Buffer.from(chunk).toString("utf8");
    if (value.endsWith("\r\n.\r\n")) {
      this.messageWrites.push(value);
      if (this.scenario.disconnectAfterData) this.queue?.fail(new Error("socket_closed_after_data"));
      else this.queue?.push(this.scenario.dataResponse ?? "250 2.0.0 queued as test-message");
      return true;
    }

    const command = value.endsWith("\r\n") ? value.slice(0, -2) : value;
    this.commands.push(command);
    if (command.startsWith("EHLO ")) {
      this.queue?.push(...(this.scenario.ehloLines ?? ["250-smtp.example.test", "250-AUTH LOGIN", "250 SIZE 100000"]));
    } else if (command === "AUTH LOGIN") {
      this.queue?.push(this.scenario.rejectAt === "auth" ? "535 5.7.8 authentication rejected" : "334 VXNlcm5hbWU6");
    } else if (this.credentialStep === 0) {
      this.credentialStep = 1;
      this.queue?.push("334 UGFzc3dvcmQ6");
    } else if (this.credentialStep === 1) {
      this.credentialStep = 2;
      this.queue?.push("235 2.7.0 authenticated");
    } else if (command.startsWith("MAIL FROM:")) {
      this.queue?.push("250 2.1.0 sender ok");
    } else if (command.startsWith("RCPT TO:")) {
      this.queue?.push(this.scenario.rejectAt === "rcpt" ? "550 5.1.1 recipient rejected" : "250 2.1.5 recipient ok");
    } else if (command === "DATA") {
      this.queue?.push("354 end data");
    } else if (command === "QUIT") {
      if (this.scenario.quitFailure) this.queue?.fail(new Error("quit_connection_lost"));
      else this.queue?.push("221 2.0.0 bye");
    } else {
      this.queue?.push("500 unexpected command");
    }
    return true;
  }

  end() {
    return this;
  }

  destroy(error?: Error) {
    if (error) this.queue?.fail(error);
    return this;
  }
}

const missionEmail = {
  to: "client@example.com",
  subject: "SMTP protocol test",
  html: "<p>Test message</p>",
  text: "Test message",
  idempotencyKey: "mission-ci-123",
  label: "customer_acknowledgment" as const,
};

function harness(scenario: Scenario = {}) {
  const queue = new LineQueue();
  const socket = new FakeSocket(scenario);
  const connectionOptions: ConnectionOptions[] = [];
  const dependencies: SmtpTransportDependencies = {
    connect: (options) => {
      connectionOptions.push(options);
      return socket as unknown as TLSSocket;
    },
    createLines: () => {
      socket.attach(queue);
      return queue;
    },
  };
  return { dependencies, socket, connectionOptions };
}

test("SMTP transport remains implicit TLS-only with certificate and hostname verification", async () => {
  const h = harness();
  const result = await sendMissionEmail(missionEmail, h.dependencies);
  assert.equal(result.status, "sent");
  assert.equal(h.connectionOptions[0]?.port, 465);
  assert.equal(h.connectionOptions[0]?.servername, "smtp.example.test");
  assert.equal(h.connectionOptions[0]?.rejectUnauthorized, true);
  assert.equal(h.connectionOptions[0]?.minVersion, "TLSv1.2");
  assert.equal(h.socket.messageWrites.length, 1);
});

test("SMTP accepts consistent multiline EHLO and reports success only after final DATA 250", async () => {
  const h = harness({ ehloLines: ["250-smtp.example.test", "250-AUTH LOGIN", "250 SIZE 100000"] });
  const result = await sendMissionEmail(missionEmail, h.dependencies);
  assert.equal(result.status, "sent");
  assert.equal(result.provider, "smtp");
  assert.match(result.providerMessageId ?? "", /queued as test-message/);
  assert.equal(h.socket.commands.filter((command) => command.startsWith("MAIL FROM:")).length, 1);
});

test("SMTP AUTH and RCPT rejections fail before DATA without a message submission", async () => {
  for (const rejectAt of ["auth", "rcpt"] as const) {
    const h = harness({ rejectAt });
    const result = await sendMissionEmail(missionEmail, h.dependencies);
    assert.equal(result.status, "failed");
    assert.equal(h.socket.messageWrites.length, 0);
  }
});

test("an explicit temporary or permanent DATA rejection fails delivery", async () => {
  for (const code of [450, 550]) {
    const h = harness({ dataResponse: `${code} message rejected` });
    const result = await sendMissionEmail(missionEmail, h.dependencies);
    assert.equal(result.status, "failed");
    assert.equal(result.errorCode, `smtp_rejected_${code}`);
    assert.equal(h.socket.messageWrites.length, 1);
  }
});

test("unexpected positive or continuation replies after DATA leave delivery unknown", async () => {
  for (const dataResponse of ["251 unexpected completion", "354 unexpected continuation"]) {
    const h = harness({ dataResponse });
    const result = await sendMissionEmail(missionEmail, h.dependencies);
    assert.equal(result.status, "unknown");
    assert.equal(result.errorCode, "smtp_delivery_unknown");
    assert.equal(h.socket.messageWrites.length, 1);
    assert.equal(h.socket.commands.filter((command) => command.startsWith("MAIL FROM:")).length, 1);
  }
});

test("an invalid subject fails before starting any SMTP transaction", async () => {
  const h = harness();
  const result = await sendMissionEmail({ ...missionEmail, subject: "Invalid\nsubject" }, h.dependencies);
  assert.equal(result.status, "failed");
  assert.equal(result.errorCode, "smtp_invalid_header");
  assert.equal(h.connectionOptions.length, 0);
  assert.equal(h.socket.messageWrites.length, 0);
});

test("lost final DATA acknowledgement is unknown and never retried", async () => {
  const h = harness({ disconnectAfterData: true });
  const result = await sendMissionEmail(missionEmail, h.dependencies);
  assert.equal(result.status, "unknown");
  assert.equal(result.errorCode, "smtp_delivery_unknown");
  assert.equal(h.socket.messageWrites.length, 1);
  assert.equal(h.socket.commands.filter((command) => command.startsWith("MAIL FROM:")).length, 1);
});

test("QUIT failure after final DATA acceptance does not turn a sent message into failure", async () => {
  const h = harness({ quitFailure: true });
  const result = await sendMissionEmail(missionEmail, h.dependencies);
  assert.equal(result.status, "sent");
});

test("SMTP response parser rejects overlong, malformed and unbounded multiline responses", async () => {
  const overlongGreeting = harness({ greeting: "220 " + "x".repeat(509) });
  assert.equal((await sendMissionEmail(missionEmail, overlongGreeting.dependencies)).status, "failed");

  const mixedCodes = harness({ ehloLines: ["250-first line", "550 mismatched final line"] });
  assert.equal((await sendMissionEmail(missionEmail, mixedCodes.dependencies)).status, "failed");

  const tooManyLines = harness({
    ehloLines: Array.from({ length: 101 }, (_value, index) => index === 100 ? "250 final line" : "250-extension"),
  });
  assert.equal((await sendMissionEmail(missionEmail, tooManyLines.dependencies)).status, "failed");
});

test("streaming SMTP line reader handles split CRLF and enforces the 512-octet limit", async () => {
  const stream = Readable.from([Buffer.from("220 ready\r"), Buffer.from("\n250 ok\r\n")]);
  const lines: string[] = [];
  for await (const line of readSmtpLines(stream as unknown as TLSSocket)) lines.push(line);
  assert.deepEqual(lines, ["220 ready", "250 ok"]);

  const oversized = Readable.from([Buffer.from("220 " + "x".repeat(508) + "\r\n")]);
  await assert.rejects(async () => {
    for await (const _line of readSmtpLines(oversized as unknown as TLSSocket)) { /* consume */ }
  }, /smtp_response_line_too_long/);
});

test("SMTP credentials remain empty runtime-only variables and HTTP mail providers are absent", () => {
  for (const key of smtpKeys) assert.match(envFile, new RegExp("^" + key + "=", "m"));
  assert.doesNotMatch(envFile, /RESEND_API_KEY|GOOGLE_GMAIL_CLIENT_SECRET|GOOGLE_GMAIL_REFRESH_TOKEN/);
  assert.doesNotMatch(sender, /api\.resend\.com|gmail\.googleapis\.com|oauth2\.googleapis\.com/i);
  assert.match(preflight, /sslmode = query\.get\("sslmode", \["verify-full"\]\)\[0\]/);
});

test("mission is persisted before optional notification", () => {
  const route = readFileSync(new URL("../src/routes/api/public/mission-request.ts", import.meta.url), "utf8");
  assert.ok(route.indexOf(".insert({") < route.indexOf("sendMissionEmail({"));
});
