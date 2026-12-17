/**
 * Shared guard for private AQVERO diagnostics.
 * Set AQVERO_DIAGNOSTIC_TOKEN as a Cloudflare Pages secret.
 * Compare SHA-256 digests so the final comparison always has a fixed length.
 */
const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff"
};

function jsonError(message, status, extraHeaders = {}) {
  return new Response(JSON.stringify({ success: false, message }), {
    status,
    headers: { ...JSON_HEADERS, ...extraHeaders }
  });
}

export async function requireDiagnosticAuth(request, env) {
  const expected = env?.AQVERO_DIAGNOSTIC_TOKEN;
  if (typeof expected !== "string" || expected.length < 24) {
    return jsonError("Diagnostic authentication is not configured.", 503);
  }

  const authorization = request?.headers?.get("authorization") || "";
  const match = /^Bearer ([^\s]{24,512})$/.exec(authorization);
  if (!match) {
    return jsonError("A valid diagnostic bearer token is required.", 401, {
      "www-authenticate": "Bearer"
    });
  }

  const encoder = new TextEncoder();
  const [expectedDigest, suppliedDigest] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(expected)),
    crypto.subtle.digest("SHA-256", encoder.encode(match[1]))
  ]);
  const a = new Uint8Array(expectedDigest);
  const b = new Uint8Array(suppliedDigest);
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a[i] ^ b[i];

  return difference === 0
    ? null
    : jsonError("A valid diagnostic bearer token is required.", 401, {
        "www-authenticate": "Bearer"
      });
}
