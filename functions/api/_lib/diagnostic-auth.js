/**
 * Shared fail-closed guard for private AQVERO diagnostics.
 * Configure AQVERO_DIAGNOSTIC_TOKEN as a Cloudflare Pages secret.
 */
const HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff"
};
function denied(message, status, extra = {}) {
  return new Response(JSON.stringify({ success: false, message }), {
    status, headers: { ...HEADERS, ...extra }
  });
}
export async function requireDiagnosticAuth(request, env) {
  const expected = env?.AQVERO_DIAGNOSTIC_TOKEN;
  if (typeof expected !== "string" || expected.length < 24) {
    return denied("Diagnostic authentication is not configured.", 503);
  }
  const header = request?.headers?.get("authorization") || "";
  const match = /^Bearer ([^\s]{24,512})$/.exec(header);
  if (!match) return denied("A valid diagnostic bearer token is required.", 401, { "www-authenticate": "Bearer" });
  const encoder = new TextEncoder();
  const [aDigest, bDigest] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(expected)),
    crypto.subtle.digest("SHA-256", encoder.encode(match[1]))
  ]);
  const a = new Uint8Array(aDigest), b = new Uint8Array(bDigest);
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a[i] ^ b[i];
  return difference === 0 ? null : denied("A valid diagnostic bearer token is required.", 401, { "www-authenticate": "Bearer" });
}
