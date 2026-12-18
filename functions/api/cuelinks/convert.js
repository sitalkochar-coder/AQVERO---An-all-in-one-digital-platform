/**
 * AQVERO Smart Shop Cuelinks conversion endpoint.
 * Converts only supported, public HTTPS retailer destinations.
 * A purchase link is returned only when Cuelinks confirms affiliated === true
 * and supplies a trusted Cuelinks tracking host.
 */
const HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff"
};

const CUELINKS_MERCHANTS = [
  "flipkart.com", "croma.com", "reliancedigital.in", "myntra.com",
  "ajio.com", "nykaa.com", "firstcry.com", "pepperfry.com",
  "tatacliq.com", "meesho.com", "walmart.com", "target.com",
  "bestbuy.com", "ebay.com", "argos.co.uk", "currys.co.uk",
  "johnlewis.com", "walmart.ca", "bestbuy.ca", "jbhifi.com.au",
  "kmart.com.au", "mediamarkt.de", "otto.de", "lazada.sg",
  "shopee.sg", "noon.com", "sharafdg.com", "bol.com", "coolblue.nl"
];

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: HEADERS });
}

function isPublicHost(host) {
  const parts = host.split(".");
  const isIpv4 = parts.length === 4 && parts.every(part =>
    part.length > 0 && part.length <= 3 &&
    [...part].every(char => char >= "0" && char <= "9") &&
    Number(part) <= 255
  );
  return Boolean(host) && host.includes(".") &&
    !host.startsWith("[") && !host.includes(":") && !isIpv4 &&
    host !== "localhost" &&
    ![".localhost", ".local", ".internal", ".test", ".invalid", ".example"].some(suffix => host.endsWith(suffix));
}

function isSupportedMerchant(host) {
  return CUELINKS_MERCHANTS.some(domain => host === domain || host.endsWith("." + domain));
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
  const origin = request.headers.get("origin");
  if (origin) {
    try {
      if (new URL(origin).origin !== new URL(request.url).origin) {
        return json({ success: false, message: "Cross-site purchase-link requests are not accepted." }, 403);
      }
    } catch {
      return json({ success: false, message: "Invalid request origin." }, 403);
    }
  }
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return json({ success: false, message: "Cross-site purchase-link requests are not accepted." }, 403);
  }
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    return json({ success: false, message: "Send a JSON request." }, 415);
  }
  const apiKey = env.CUELINKS_API_KEY;
  if (typeof apiKey !== "string" || !apiKey.trim()) {
    return json({ success: false, message: "Purchase-link service is temporarily unavailable." }, 503);
  }

  let body;
  try {
    const rawBody = await request.text();
    if (rawBody.length > 4096) return json({ success: false, message: "Request is too large." }, 413);
    body = JSON.parse(rawBody);
  } catch {
    return json({ success: false, message: "Send a valid product URL." }, 400);
  }

  let destination;
  try {
    const raw = typeof body?.url === "string" ? body.url.trim() : "";
    if (!raw || raw.length > 2048) throw new Error("invalid");
    destination = new URL(raw);
  } catch {
    return json({ success: false, message: "Enter a valid product or retailer URL." }, 400);
  }

  const host = destination.hostname.toLowerCase();
  if (destination.protocol !== "https:" || destination.username || destination.password ||
      (destination.port && destination.port !== "443") || !isPublicHost(host)) {
    return json({ success: false, message: "Only public HTTPS retailer URLs are supported." }, 400);
  }
  if (!isSupportedMerchant(host)) {
    return json({ success: false, message: "This retailer is not enabled for Cuelinks conversion." }, 400);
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
      return json({
        success: false,
        message: "Cuelinks could not prepare a purchase link right now.",
        providerStatus: upstream.status
      }, 502);
    }
    const result = payload?.data && typeof payload.data === "object" ? payload.data : payload;
    const trackingUrl = approvedTrackingUrl(result?.tracking_url || result?.short_url || result?.url);
    if (result?.affiliated !== true || !trackingUrl) {
      return json({
        success: false,
        affiliated: false,
        message: "Cuelinks did not confirm an eligible affiliate campaign for this retailer link."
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
