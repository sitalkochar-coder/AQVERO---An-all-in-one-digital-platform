/**
 * Keep the legacy Cloudflare Pages hostname from serving a duplicate copy.
 * Preserve the requested path and query string on the canonical domain.
 * Ensure shared AQVERO scripts are present on every HTML page.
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
  const additions = [];
  if (!/\bsrc\s*=\s*["'](?:\/|\.\/)?script\.js(?:[?#][^"']*)?["']/i.test(html)) {
    additions.push('<script src="/script.js" defer></script>');
  }
  if (!/\bsrc\s*=\s*["'](?:\/|\.\/)?ads\.js(?:[?#][^"']*)?["']/i.test(html)) {
    additions.push('<script src="/ads.js" defer></script>');
  }

  const updated = additions.length
    ? (/<\/body\s*>/i.test(html)
        ? html.replace(/<\/body\s*>/i, additions.join("") + "</body>")
        : html + additions.join(""))
    : html;

  // The body has been decoded into text and is being reconstructed. Remove
  // transport headers tied to the original encoded byte stream in every case.
  const headers = new Headers(response.headers);
  headers.delete("content-length");
  headers.delete("content-encoding");
  return new Response(updated, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}
