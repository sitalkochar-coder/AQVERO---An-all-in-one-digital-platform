import { requireDiagnosticAuth } from "../_lib/diagnostic-auth.js";
/**
 * AQVERO Cuelinks API v3 read-only diagnostic.
 * Requires Cloudflare Pages secret: CUELINKS_API_KEY.
 * Probes the documented-by-independent-implementations v3 campaigns route.
 * Does not create links, change account settings, or return the API key.
 */
const HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff"
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: HEADERS });
}

function safeSample(record) {
  if (!record || typeof record !== "object" || Array.isArray(record)) return null;
  const allowed = ["id", "name", "domain", "access_status", "payout_type", "payout_currency"];
  const sample = {};
  for (const key of allowed) {
    const value = record[key];
    if (["string", "number", "boolean"].includes(typeof value)) sample[key] = value;
  }
  return sample;
}

export async function onRequestGet({ request, env }) {
  const authResponse = await requireDiagnosticAuth(request, env);
  if (authResponse) return authResponse;
  const apiKey = env.CUELINKS_API_KEY;
  if (typeof apiKey !== "string" || !apiKey.trim()) {
    return json({ success: false, stage: "configuration", message: "CUELINKS_API_KEY is not available to this Pages Function." }, 503);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const upstream = await fetch("https://developers.cuelinks.com/pub_api/v3/campaigns.json", {
      method: "GET",
      headers: {
        "Authorization": "Token " + apiKey.trim(),
        "Accept": "application/json",
        "Content-Type": "application/json"
      },
      signal: controller.signal,
    });

    const raw = await upstream.text();
    let payload;
    try { payload = JSON.parse(raw); }
    catch {
      return json({
        success: false,
        stage: "provider-response",
        providerStatus: upstream.status,
        contentType: upstream.headers.get("content-type") || null,
        message: "Cuelinks returned a non-JSON response.",
        responsePreview: raw.slice(0, 350)
      }, 502);
    }

    if (!upstream.ok) {
      const message = typeof payload?.message === "string" ? payload.message.slice(0, 350) :
        typeof payload?.error === "string" ? payload.error.slice(0, 350) : "Provider rejected the read-only campaigns request.";
      return json({
        success: false,
        stage: "provider-auth-or-permission",
        providerStatus: upstream.status,
        message
      }, 502);
    }

    const records = Array.isArray(payload?.data) ? payload.data :
      Array.isArray(payload?.campaigns) ? payload.campaigns :
      Array.isArray(payload?.data?.campaigns) ? payload.data.campaigns : null;

    return json({
      success: true,
      stage: "authenticated-read",
      providerStatus: upstream.status,
      topLevelKeys: payload && typeof payload === "object" ? Object.keys(payload).slice(0, 20) : [],
      campaignCount: records ? records.length : null,
      pagination: payload?.meta && typeof payload.meta === "object" ? payload.meta : null,
      sampleCampaign: records?.length ? safeSample(records[0]) : null,
      message: records ? "Cuelinks campaigns endpoint responded successfully." : "Authentication succeeded, but the campaigns response shape needs inspection."
    });
  } catch (error) {
    return json({
      success: false,
      stage: error?.name === "AbortError" ? "timeout" : "network",
      errorName: typeof error?.name === "string" ? error.name : "UnknownError",
      causeCode: typeof error?.cause?.code === "string" ? error.cause.code.slice(0, 80) : null,
      message: error?.name === "AbortError" ? "Cuelinks API request timed out." : "Cuelinks request failed before receiving an HTTP response."
    }, 502);
  } finally {
    clearTimeout(timeout);
  }
}
