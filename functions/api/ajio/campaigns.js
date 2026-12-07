/**
 * Secure Trackier publisher-campaign lookup for AQVERO.
 * Cloudflare Pages secret required: AJIO_TRACKIER_API_KEY
 *
 * Calls the documented Trackier Publisher API from the server so browser CORS
 * restrictions do not apply. The API key is never sent to the client.
 */
const HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff"
};

function reply(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: HEADERS });
}

export async function onRequestGet({ request, env }) {
  const apiKey = env.AJIO_TRACKIER_API_KEY;
  if (!apiKey) {
    return reply({
      error: "Trackier API is not configured. Add AJIO_TRACKIER_API_KEY as a Cloudflare Pages secret."
    }, 503);
  }

  const incoming = new URL(request.url);
  const page = Math.max(1, Math.min(10000, Number.parseInt(incoming.searchParams.get("page") || "1", 10) || 1));
  const limit = Math.max(1, Math.min(1000, Number.parseInt(incoming.searchParams.get("limit") || "1000", 10) || 1000));
  const showApproved = incoming.searchParams.get("showApproved");

  const upstreamUrl = new URL("https://api.trackier.com/v2/publisher/campaigns");
  upstreamUrl.searchParams.set("limit", String(limit));
  upstreamUrl.searchParams.set("page", String(page));
  if (showApproved === "0" || showApproved === "1") {
    upstreamUrl.searchParams.set("showApproved", showApproved);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const upstream = await fetch(upstreamUrl.toString(), {
      method: "GET",
      headers: {
        "Accept": "application/json",
        "X-Api-Key": apiKey
      },
      signal: controller.signal
    });

    const raw = await upstream.text();
    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      data = { message: raw.slice(0, 500) };
    }

    if (!upstream.ok) {
      return reply({
        error: "Trackier rejected the campaign-list request.",
        providerStatus: upstream.status,
        details: typeof data?.message === "string" ? data.message.slice(0, 400) : undefined
      }, 502);
    }

    return reply({ success: true, data });
  } catch (error) {
    return reply({
      error: error?.name === "AbortError"
        ? "Trackier campaign lookup timed out. Try again."
        : "AQVERO could not reach Trackier."
    }, 502);
  } finally {
    clearTimeout(timeout);
  }
}
