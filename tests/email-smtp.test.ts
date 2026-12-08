import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const sender=readFileSync(new URL("../src/lib/email/send.server.ts",import.meta.url),"utf8");
const env=readFileSync(new URL("../.env.example",import.meta.url),"utf8");
test("mail transport is SMTP TLS only",()=>{assert.match(sender,/tlsConnect\(/);assert.match(sender,/rejectUnauthorized:\s*true/);assert.match(sender,/minVersion:\s*"TLSv1\.2"/);assert.match(sender,/port !== 465/);assert.doesNotMatch(sender,/api\.resend\.com|gmail\.googleapis\.com|oauth2\.googleapis\.com/i);});
test("SMTP credentials are documented only as empty environment variables",()=>{for(const key of ["SMTP_HOST","SMTP_PORT","SMTP_USER","SMTP_PASSWORD","SMTP_FROM"])assert.match(env,new RegExp("^"+key+"=","m"));assert.doesNotMatch(env,/RESEND_API_KEY|GOOGLE_GMAIL_CLIENT_SECRET|GOOGLE_GMAIL_REFRESH_TOKEN/);});
test("mission is persisted before optional notification",()=>{const route=readFileSync(new URL("../src/routes/api/public/mission-request.ts",import.meta.url),"utf8");assert.ok(route.indexOf('.insert({')<route.indexOf("sendMissionEmail({"));});
