import { strict as assert } from "node:assert";
import { test } from "bun:test";

import { authErrorMessage } from "../src/lib/auth-ux";

test("sign-in errors are localized without exposing provider messages", () => {
  assert.equal(
    authErrorMessage({ code: "invalid_credentials", message: "provider raw text" }, "fr", "signIn"),
    "Le courriel ou le mot de passe est invalide.",
  );
  assert.equal(
    authErrorMessage({ code: "invalid_credentials", message: "provider raw text" }, "en", "signIn"),
    "The email or password is invalid.",
  );
});

test("forgot-password transport failures never claim an email was sent", () => {
  assert.equal(
    authErrorMessage({ code: "unexpected_failure" }, "fr", "resetRequest"),
    "Le service de réinitialisation est temporairement indisponible. Réessayez plus tard.",
  );
});

test("missing or expired reset sessions get an explicit recovery path", () => {
  assert.equal(
    authErrorMessage({ name: "AuthSessionMissingError" }, "en", "passwordUpdate"),
    "This password reset link is invalid or expired. Request a new link.",
  );
  assert.equal(
    authErrorMessage({ code: "otp_expired" }, "fr", "passwordUpdate"),
    "Ce lien de réinitialisation est invalide ou expiré. Demandez un nouveau lien.",
  );
});
