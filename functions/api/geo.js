// Cloudflare Pages exposes the visitor's country on the request context.
export async function onRequest({ request }) {
  const country = request.cf?.country || request.headers.get("CF-IPCountry") || null;
  return new Response(JSON.stringify({ country }), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff"
    }
  });
}
