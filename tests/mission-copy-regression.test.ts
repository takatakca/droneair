import { test } from "bun:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";

const i18n = readFileSync(new URL("../src/lib/i18n.tsx", import.meta.url), "utf8");
const form = readFileSync(new URL("../src/components/MissionForm.tsx", import.meta.url), "utf8");

test("mission confirmation copy never promises email unless delivery was acknowledged", () => {
  assert.match(form, /acknowledgmentSent \? f\.confirmEmailSent : f\.confirmEmailNotSent/);

  assert.match(i18n, /confirmEmailSent:/);
  assert.match(i18n, /confirmEmailNotSent:/);
  assert.match(i18n, /courriel de confirmation a été envoyé/);
  assert.match(i18n, /confirmation email was sent/);

  assert.doesNotMatch(
    i18n,
    /Après l’envoi du formulaire, un courriel de confirmation vous est transmis/,
  );
  assert.doesNotMatch(
    i18n,
    /After the form is submitted, a confirmation email is sent to you/,
  );
});
