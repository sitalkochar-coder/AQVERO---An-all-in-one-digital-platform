/**
 * Keep the legacy Cloudflare Pages hostname from serving a duplicate copy.
 * Preserve the requested path and query string on the canonical domain.
 * Ensure the shared Monetag loader is present on every HTML page.
 */
const LEGACY_HOST = "aqvero---an-all-in-one-digital-platform.pages.dev";
const CANONICAL_ORIGIN = "https://aqvero.in";

export async function onRequest(context) {
  const requestUrl = new URL(context.request.url);

  if (
    requestUrl.hostname === LEGACY_HOST &&
    (context.request.method === "GET" || context.request.method === "HEAD")
  ) {
    const destination = new URL(requestUrl.pathname + requestUrl.search, CANONICAL_ORIGIN);
    return Response.redirect(destination.toString(), 301);
  }

  const response = await context.next();
  const contentType = response.headers.get("content-type") || "";
  if (
    context.request.method !== "GET" ||
    !contentType.toLowerCase().includes("text/html") ||
    response.status !== 200
  ) {
    return response;
  }

  const html = await response.text();
  if (/\bsrc\s*=\s*["']\/ads\.js["']/i.test(html)) {
    return new Response(html, { status: response.status, statusText: response.statusText, headers: response.headers });
  }

  const script = '<script src="/ads.js" defer></script>';
  const updated = /<\/body\s*>/i.test(html)
    ? html.replace(/<\/body\s*>/i, script + "</body>")
    : html + script;

  const headers = new Headers(response.headers);
  headers.delete("content-length");
  headers.delete("content-encoding");
  return new Response(updated, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}
