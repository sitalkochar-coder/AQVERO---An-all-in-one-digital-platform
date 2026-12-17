import { requireDiagnosticAuth } from "../_lib/diagnostic-auth.js";
/**
 * AQVERO Cuelinks API v3 read-only offers diagnostic.
 * Requires Cloudflare Pages secret: CUELINKS_API_KEY.
 * Tests read:offers only. Does not create links or change account settings.
 * Never returns the API key, raw offer records, or affiliate tracking URLs.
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
  const allowed = [
    "id", "title", "name", "description", "offer_type", "discount",
    "code", "campaign_id", "campaign_name", "starts_at", "ends_at"
  ];
  const sample = {};
  for (const key of allowed) {
    const value = record[key];
    if (["string", "number", "boolean"].includes(typeof value)) {
      sample[key] = typeof value === "string" ? value.slice(0, 240) : value;
    }
  }
  return sample;
}

// Return structure only: never return field values, URLs, or full provider records.
function inspectShape(value, prefix = "", depth = 0, output = new Map()) {
  if (depth > 3 || value === null) return output;
  if (Array.isArray(value)) {
    const path = prefix || "$";
    output.set(path, "array");
    if (value.length) {
      const first = value.find(item => item !== null);
      if (first !== undefined) inspectShape(first, path + "[]", depth + 1, output);
    }
    return output;
  }
  if (typeof value === "object") {
    for (const [key, child] of Object.entries(value).slice(0, 100)) {
      const path = prefix ? prefix + "." + key : key;
      const type = child === null ? "null" : Array.isArray(child) ? "array" : typeof child;
      output.set(path, type);
      if (child && typeof child === "object") inspectShape(child, path, depth + 1, output);
    }
    return output;
  }
  if (prefix) output.set(prefix, typeof value);
  return output;
}

function schemaSummary(records) {
  const fields = new Map();
  for (const record of (records || []).slice(0, 30)) {
    for (const [path, type] of inspectShape(record)) {
      const existing = fields.get(path) || new Set();
      existing.add(type);
      fields.set(path, existing);
    }
  }
  const entries = [...fields.entries()].slice(0, 250).map(([path, types]) => ({
    path,
    types: [...types].sort(),
    possibleProductField: /product|sku|gtin|ean|upc|brand|image|price|currency|merchant|retailer|url|link|catalog|availability|stock/i.test(path),
    urlLikeField: /url|link|href|image/i.test(path)
  }));
  return {
    recordsInspected: Math.min((records || []).length, 30),
    fieldCount: entries.length,
    fields: entries
  };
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
      sampleOffer: records?.length ? safeSample(records[0]) : null,
      offerSchema: records ? schemaSummary(records) : null,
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
