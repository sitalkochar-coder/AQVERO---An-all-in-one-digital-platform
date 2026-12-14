/**
 * AQVERO Cuelinks API v3 write:links diagnostic.
 * POST /api/cuelinks/link-test with { "url": "https://www.amazon.in/dp/..." }.
 * Server-side only; never exposes the API key or full tracking URL.
 * This test creates a link conversion at Cuelinks but does not publish it.
 */
const HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff"
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: HEADERS });
}

function safeHost(value) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return null;
    const host = url.hostname.toLowerCase();
    if (
      host === "clnk.in" || host.endsWith(".clnk.in") ||
      host === "linksredirect.com" || host.endsWith(".linksredirect.com")
    ) return host;
    return null;
  } catch {
    return null;
  }
}

export async function onRequestPost({ request, env }) {
  const apiKey = env.CUELINKS_API_KEY;
  if (typeof apiKey !== "string" || !apiKey.trim()) {
    return json({ success: false, stage: "configuration", message: "CUELINKS_API_KEY is not available to this Pages Function." }, 503);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ success: false, stage: "input", message: "Send valid JSON containing a url field." }, 400);
  }

  let destination;
  try {
    destination = new URL(String(body?.url || ""));
  } catch {
    return json({ success: false, stage: "input", message: "A valid HTTPS Amazon India product URL is required." }, 400);
  }

  if (
    destination.protocol !== "https:" ||
    !["amazon.in", "www.amazon.in"].includes(destination.hostname.toLowerCase()) ||
    !/^\/dp\/[A-Z0-9]{10}(?:\/|$)/i.test(destination.pathname)
  ) {
    return json({ success: false, stage: "input", message: "For this controlled test, provide an Amazon.in product URL in /dp/ASIN format." }, 400);
  }

  // Remove existing Amazon Associates/ref query parameters so the test isolates Cuelinks conversion.
  const cleanUrl = "https://www.amazon.in" + destination.pathname.split("/").slice(0, 3).join("/");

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
      body: JSON.stringify({ url: cleanUrl, shorten: true }),
      signal: controller.signal
    });

    const raw = await upstream.text();
    let payload;
    try {
      payload = JSON.parse(raw);
    } catch {
      return json({
        success: false,
        stage: "provider-response",
        providerStatus: upstream.status,
        contentType: upstream.headers.get("content-type") || null,
        message: "Cuelinks returned a non-JSON response.",
        responsePreview: raw.slice(0, 300)
      }, 502);
    }

    if (!upstream.ok) {
      const message = typeof payload?.message === "string" ? payload.message.slice(0, 300) :
        typeof payload?.error === "string" ? payload.error.slice(0, 300) :
        "Cuelinks rejected the link conversion request.";
      return json({
        success: false,
        stage: upstream.status === 401 ? "authentication" :
          upstream.status === 403 ? "permission" :
          upstream.status === 422 ? "input-validation" : "provider-error",
        providerStatus: upstream.status,
        message
      }, 502);
    }

    const result = payload?.data && typeof payload.data === "object" ? payload.data : payload;
    const trackingUrl = result?.tracking_url || result?.short_url || result?.url;
    const trackingHost = safeHost(trackingUrl);

    return json({
      success: true,
      stage: "link-conversion-response",
      providerStatus: upstream.status,
      affiliated: result?.affiliated === true,
      trackingUrlReturned: Boolean(trackingHost),
      trackingHost,
      campaignName: typeof result?.campaign?.name === "string" ? result.campaign.name.slice(0, 120) :
        typeof result?.merchant_name === "string" ? result.merchant_name.slice(0, 120) : null,
      message: result?.affiliated === true && trackingHost
        ? "Cuelinks confirmed an affiliated link and returned an approved tracking host. The link was not published."
        : "Cuelinks responded, but did not confirm a monetizable affiliated link."
    });
  } catch (error) {
    return json({
      success: false,
      stage: error?.name === "AbortError" ? "timeout" : "network",
      message: error?.name === "AbortError"
        ? "Cuelinks link conversion request timed out."
        : "Cuelinks link conversion request failed before receiving an HTTP response."
    }, 502);
  } finally {
    clearTimeout(timeout);
  }
}
