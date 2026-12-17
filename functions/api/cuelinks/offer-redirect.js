/**
 * Server-side Cuelinks offer redirect.
 * Re-reads the requested offer from the authenticated feed, checks active
 * status and date bounds, validates the network tracking host, then redirects.
 * The raw tracking URL is never returned in JSON or exposed in page markup.
 */
const HEADERS = {
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer"
};
function response(message, status = 404) {
  return new Response(message, { status, headers: { ...HEADERS, "content-type": "text/plain; charset=utf-8" } });
}
function approvedCampaignIds(env) {\n  return new Set(String(env.CUELINKS_APPROVED_CAMPAIGN_IDS || "").split(",").map(value => value.trim()).filter(value => /^\\d{1,16}$/.test(value)));\n}\nfunction safeTrackingUrl(value) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    const allowed = host === "clnk.in" || host.endsWith(".clnk.in") ||
      host === "linksredirect.com" || host.endsWith(".linksredirect.com");
    if (url.protocol !== "https:" || !allowed || url.username || url.password ||
        (url.port && url.port !== "443")) return null;
    return url.toString();
  } catch { return null; }
}
function dateIsValid(value, now) {
  if (!value) return true;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) && timestamp <= now;
}
function dateNotExpired(value, now) {
  if (!value) return true;
  // Provider date-only end dates remain valid through that calendar day.
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value + "T23:59:59.999Z" : value;
  const timestamp = Date.parse(normalized);
  return Number.isFinite(timestamp) && timestamp >= now;
}
export async function onRequestGet({ request, env }) {
  const key = env.CUELINKS_FULL_ACCESS_API_KEY;
  if (typeof key !== "string" || !key.trim()) return response("Offer link service is not configured.", 503);
  const params = new URL(request.url).searchParams;
  const rawId = params.get("id") || "";
  const rawPage = params.get("page") || "1";
  if (!/^\d{1,16}$/.test(rawId) || !/^\d{1,4}$/.test(rawPage)) return response("Invalid offer reference.", 400);
  const id = Number(rawId);
  const page = Number(rawPage);
  if (!Number.isSafeInteger(id) || id <= 0 || !Number.isInteger(page) || page < 1 || page > 1000) {
    return response("Invalid offer reference.", 400);
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const upstream = await fetch("https://developers.cuelinks.com/pub_api/v3/offers.json?page=" + page + "&per_page=30", {
      headers: { "Authorization": "Token " + key.trim(), "Accept": "application/json" },
      signal: controller.signal
    });
    if (!upstream.ok) return response("The affiliate network could not verify this offer.", 502);
    const payload = await upstream.json();
    const records = Array.isArray(payload?.data) ? payload.data :
      Array.isArray(payload?.offers) ? payload.offers :
      Array.isArray(payload?.data?.offers) ? payload.data.offers : [];
    const offer = records.find(item => Number(item?.id) === id);
    if (!offer) return response("This offer could not be found. Please refresh Smart Shop.", 404);
    const approvedIds = approvedCampaignIds(env);\n    if (!approvedIds.has(String(offer.campaign_id || ""))) return response("This campaign is not on AQVERO’s verified publisher-approval list.", 403);\n    const status = String(offer.status || "").trim().toLowerCase();
    if (status !== "active") return response("This offer is not confirmed active by the affiliate network.", 410);
    const now = Date.now();
    if (!dateIsValid(offer.start_date, now) || !dateNotExpired(offer.end_date, now)) {
      return response("This offer is outside its stated validity dates.", 410);
    }
    const trackingUrl = safeTrackingUrl(offer.tracking_url);
    if (!trackingUrl) return response("The network did not provide a trusted purchase destination.", 410);
    return new Response(null, { status: 302, headers: { ...HEADERS, location: trackingUrl } });
  } catch (error) {
    return response(error?.name === "AbortError" ? "Offer verification timed out. Please retry." : "Offer verification is temporarily unavailable.", 502);
  } finally {
    clearTimeout(timeout);
  }
}
