/**
 * Keep the legacy Cloudflare Pages hostname from serving a duplicate copy.
 * Preserve the requested path and query string on the canonical domain.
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

  return context.next();
}
