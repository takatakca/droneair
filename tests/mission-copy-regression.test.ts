import { test } from "bun:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";

const i18n = readFileSync(new URL("../src/lib/i18n.tsx", import.meta.url), "utf8");
const form = readFileSync(new URL("../src/components/MissionForm.tsx", import.meta.url), "utf8");

test("mission confirmation copy distinguishes sent, failed and ambiguous email delivery", () => {
  assert.match(form, /acknowledgmentStatus === "sent"/);
  assert.match(form, /acknowledgmentStatus === "unknown"/);
  assert.match(i18n, /confirmEmailSent:/);
  assert.match(i18n, /confirmEmailNotSent:/);
  assert.match(i18n, /confirmEmailUnknown:/);
  assert.match(i18n, /courriel de confirmation a été envoyé/);
  assert.match(i18n, /livraison du courriel de confirmation n’a pas pu être confirmée/);
  assert.match(i18n, /confirmation email was sent/);
  assert.match(i18n, /delivery of the confirmation email could not be confirmed/);

  assert.doesNotMatch(
    i18n,
    /Après l’envoi du formulaire, un courriel de confirmation vous est transmis/,
  );
  assert.doesNotMatch(
    i18n,
    /After the form is submitted, a confirmation email is sent to you/,
  );
});
