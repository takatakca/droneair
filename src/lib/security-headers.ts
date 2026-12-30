// Baseline headers for every response. The CSP is deliberately limited to directives
// that cannot change how the page renders (no script, style, font or image rules).
export const securityHeaders: Record<string, string> = {
  "Content-Security-Policy":
    "base-uri 'self'; object-src 'none'; frame-ancestors 'self'; form-action 'self'",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  // One day only, no subdomains: raise after TLS is verified on apex and www (issue #2).
  "Strict-Transport-Security": "max-age=86400",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "SAMEORIGIN",
};

// Route rules do not reach error responses such as the 404 page, so the server entry adds them too.
export function withSecurityHeaders(response: Response): Response {
  const copy = new Response(response.body, response);
  for (const [name, value] of Object.entries(securityHeaders)) copy.headers.set(name, value);
  return copy;
}
