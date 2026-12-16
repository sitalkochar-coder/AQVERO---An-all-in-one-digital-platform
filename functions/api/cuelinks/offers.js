/**
 * AQVERO Cuelinks API v3 read-only offers diagnostic.
 * Requires Cloudflare Pages secret: CUELINKS_API_KEY.
 * Tests read:offers only. Does not create links or change account settings.
 * Never returns the API key, raw offer records, or affiliate tracking URLs.
 */
import { requireDiagnosticAuth } from "../_lib/diagnostic-auth.js";
import { summarizeCuelinksRecords } from "../../lib/cuelinks-schema.mjs";

const HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff"
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: HEADERS });
}

export async function onRequestGet({ request, env }) {
  const authResponse = await requireDiagnosticAuth(request, env);
  if (authResponse) return authResponse;
  const apiKey = env.CUELINKS_API_KEY;
  if (typeof apiKey !== "string" || !apiKey.trim()) {
    return json({
      success: false,
      stage: "configuration",
      message: "CUELINKS_API_KEY is not available to this Pages Function."
    }, 503);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const upstream = await fetch("https://developers.cuelinks.com/pub_api/v3/offers.json", {
      method: "GET",
      headers: {
        "Authorization": "Token " + apiKey.trim(),
        "Accept": "application/json",
        "Content-Type": "application/json"
      },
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
        "Provider rejected the read-only offers request.";
      return json({
        success: false,
        stage: "provider-auth-or-permission",
        providerStatus: upstream.status,
        message
      }, 502);
    }

    const records = Array.isArray(payload?.data) ? payload.data :
      Array.isArray(payload?.offers) ? payload.offers :
      Array.isArray(payload?.data?.offers) ? payload.data.offers : null;

    return json({
      success: true,
      stage: "authenticated-read",
      providerStatus: upstream.status,
      topLevelKeys: payload && typeof payload === "object" ? Object.keys(payload).slice(0, 20) : [],
      offerCount: records ? records.length : null,
      pagination: payload?.meta && typeof payload.meta === "object" ? payload.meta : null,
      
      offerSchema: records ? summarizeCuelinksRecords(records) : null,
      message: records
        ? "Cuelinks offers endpoint responded successfully; schema inspection contains field names and types only."
        : "Authentication succeeded, but the offers response shape needs inspection."
    });
  } catch (error) {
    return json({
      success: false,
      stage: error?.name === "AbortError" ? "timeout" : "network",
      errorName: typeof error?.name === "string" ? error.name : "UnknownError",
      causeCode: typeof error?.cause?.code === "string" ? error.cause.code.slice(0, 80) : null,
      message: error?.name === "AbortError"
        ? "Cuelinks offers request timed out."
        : "Cuelinks offers request failed before receiving an HTTP response."
    }, 502);
  } finally {
    clearTimeout(timeout);
  }
}
