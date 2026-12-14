import type { Lang } from "@/lib/i18n";

type AuthContext = "signIn" | "signUp" | "resetRequest" | "passwordUpdate";
type AuthErrorLike = { code?: string | null; name?: string | null; status?: number | null };

const messages = {
  fr: {
    generic: "La demande n’a pas pu être complétée. Réessayez.",
    invalidCredentials: "Le courriel ou le mot de passe est invalide.",
    emailNotConfirmed: "Confirmez votre adresse courriel avant de vous connecter.",
    rateLimited: "Trop de tentatives. Réessayez dans quelques minutes.",
    weakPassword: "Le mot de passe ne respecte pas les exigences de sécurité.",
    accountExists: "Un compte existe déjà pour cette adresse courriel.",
    resetUnavailable: "Le service de réinitialisation est temporairement indisponible. Réessayez plus tard.",
    resetExpired: "Ce lien de réinitialisation est invalide ou expiré. Demandez un nouveau lien.",
  },
  en: {
    generic: "The request could not be completed. Please try again.",
    invalidCredentials: "The email or password is invalid.",
    emailNotConfirmed: "Confirm your email address before signing in.",
    rateLimited: "Too many attempts. Try again in a few minutes.",
    weakPassword: "The password does not meet the security requirements.",
    accountExists: "An account already exists for this email address.",
    resetUnavailable: "Password reset is temporarily unavailable. Please try again later.",
    resetExpired: "This password reset link is invalid or expired. Request a new link.",
  },
} as const;

export function authErrorMessage(error: unknown, lang: Lang, context: AuthContext): string {
  const copy = messages[lang];
  const code =
    error && typeof error === "object" && "code" in error
      ? String((error as AuthErrorLike).code ?? "")
      : "";
  const name =
    error && typeof error === "object" && "name" in error
      ? String((error as AuthErrorLike).name ?? "")
      : "";

  if (code === "over_request_rate_limit" || code === "over_email_send_rate_limit" || code === "too_many_requests") {
    return copy.rateLimited;
  }
  if (context === "signIn" && (code === "invalid_credentials" || code === "user_not_found")) {
    return copy.invalidCredentials;
  }
  if (context === "signIn" && code === "email_not_confirmed") return copy.emailNotConfirmed;
  if (context === "signUp" && (code === "weak_password" || code === "validation_failed")) return copy.weakPassword;
  if (context === "signUp" && (code === "user_already_exists" || code === "email_exists")) return copy.accountExists;
  if (
    context === "passwordUpdate" &&
    (name === "AuthSessionMissingError" ||
      ["session_not_found", "otp_expired", "bad_jwt", "invalid_grant", "flow_state_expired"].includes(code))
  ) {
    return copy.resetExpired;
  }
  if (context === "resetRequest") return copy.resetUnavailable;
  return copy.generic;
}
