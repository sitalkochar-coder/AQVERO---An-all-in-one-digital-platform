/**
 * AQVERO production Cuelinks conversion endpoint.
 * Tata CLiQ only for the initial rollout. API credentials remain server-side.
 * Returns a tracking URL only after Cuelinks confirms affiliation.
 */
const HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff"
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: HEADERS });
}

function approvedTrackingUrl(value) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    if (url.protocol !== "https:" || url.username || url.password ||
        (url.port && url.port !== "443")) return null;
    if (host === "clnk.in" || host.endsWith(".clnk.in") ||
        host === "linksredirect.com" || host.endsWith(".linksredirect.com")) {
      return url.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export async function onRequestPost({ request, env }) {
  if (request.headers.get("content-type")?.toLowerCase().includes("application/json") !== true) {
    return json({ success: false, message: "Send a JSON request." }, 415);
  }
  const apiKey = env.CUELINKS_API_KEY;
  if (typeof apiKey !== "string" || !apiKey.trim()) {
    return json({ success: false, message: "Purchase-link service is temporarily unavailable." }, 503);
  }

  let body;
  try { body = await request.json(); }
  catch { return json({ success: false, message: "Send a valid product URL." }, 400); }

  let destination;
  try { destination = new URL(String(body?.url || "")); }
  catch { return json({ success: false, message: "Enter a valid product URL." }, 400); }

  const host = destination.hostname.toLowerCase();
  if (destination.protocol !== "https:" || destination.username || destination.password ||
      (destination.port && destination.port !== "443") ||
      !(host === "tatacliq.com" || host.endsWith(".tatacliq.com"))) {
    return json({ success: false, message: "Only Tata CLiQ HTTPS product pages are supported." }, 400);
  }
  destination.hash = "";

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const upstream = await fetch("https://developers.cuelinks.com/pub_api/v3/links/convert", {
      method: "POST",
      headers: {
        "Authorization": "Token " + apiKey.trim(),
        "Accept": "application/json",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ url: destination.toString(), shorten: true }),
      signal: controller.signal
    });
    let payload;
    try { payload = await upstream.json(); }
    catch { return json({ success: false, message: "Cuelinks returned an unreadable response." }, 502); }
    if (!upstream.ok) {
      return json({ success: false, message: "Cuelinks could not prepare a purchase link right now." }, 502);
    }
    const result = payload?.data && typeof payload.data === "object" ? payload.data : payload;
    const trackingUrl = approvedTrackingUrl(result?.tracking_url || result?.short_url || result?.url);
    if (result?.affiliated !== true || !trackingUrl) {
      return json({
        success: false,
        affiliated: false,
        message: "Cuelinks did not confirm an eligible Tata CLiQ purchase link."
      }, 200);
    }
    return json({ success: true, affiliated: true, trackingUrl });
  } catch (error) {
    return json({
      success: false,
      message: error?.name === "AbortError"
        ? "Cuelinks request timed out. Please try again."
        : "Cuelinks is temporarily unreachable. Please try again."
    }, 502);
  } finally {
    clearTimeout(timeout);
  }
}
