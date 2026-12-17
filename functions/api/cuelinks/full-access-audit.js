/**
 * Read-only diagnostic for a separately configured Cuelinks full-access key.
 * Configure CUELINKS_FULL_ACCESS_API_KEY as a Cloudflare Pages secret.
 * Probes only the existing v3 campaigns/offers endpoints; never writes,
 * returns raw provider records, or exposes tracking URLs or credentials.
 * Requires the private CUELINKS_AUDIT_ACCESS_TOKEN header.
 */
const HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff"
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: HEADERS });
}

function recordsFrom(payload, kind) {
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.[kind])) return payload[kind];
  if (Array.isArray(payload?.data?.[kind])) return payload.data[kind];
  return null;
}

function summarizeValues(records, field) {
  const counts = new Map();
  for (const record of (records || []).slice(0, 30)) {
    const value = record && record[field];
    if (typeof value !== "string" && typeof value !== "number") continue;
    const label = String(value).trim().slice(0, 80);
    if (label) counts.set(label, (counts.get(label) || 0) + 1);
  }
  return [...counts.entries()].map(([value, count]) => ({ value, sampleCount: count }));
}

function cleanPagination(meta, fallbackPage) {
  if (!meta || typeof meta !== "object") return null;
  const result = {};
  for (const key of ["page", "per_page", "total", "total_pages", "next_page", "prev_page"]) {
    const value = meta[key];
    if (value === null || value === undefined || value === "") { result[key] = null; continue; }
    const number = Number(value);
    if (Number.isSafeInteger(number) && number >= 0) result[key] = number;
  }
  if (result.page === undefined) result.page = fallbackPage;
  return result;
}

function inspect(records) {
  const fields = new Map();
  for (const record of (records || []).slice(0, 30)) {
    if (!record || typeof record !== "object" || Array.isArray(record)) continue;
    const visit = (value, prefix = "", depth = 0) => {
      if (depth > 3 || value === null || typeof value !== "object") return;
      for (const [key, child] of Object.entries(value).slice(0, 100)) {
        const path = prefix ? prefix + "." + key : key;
        const type = child === null ? "null" : Array.isArray(child) ? "array" : typeof child;
        const types = fields.get(path) || new Set();
        types.add(type);
        fields.set(path, types);
        if (child && typeof child === "object") {
          const sample = Array.isArray(child) ? child.slice(0, 1) : child;
          if (Array.isArray(sample)) sample.forEach(item => visit(item, path + "[]", depth + 1));
          else visit(sample, path, depth + 1);
        }
      }
    };
    visit(record);
  }
  return [...fields.entries()].slice(0, 300).map(([path, types]) => ({
    path,
    types: [...types].sort(),
    productRelated: /product|sku|gtin|ean|upc|brand|image|price|currency|availability|stock|catalog|item|merchant|retailer/i.test(path)
  }));
}

async function probe(apiKey, endpoint, kind, page) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch("https://developers.cuelinks.com/pub_api/v3/" + endpoint + "?page=" + page + "&per_page=30", {
      method: "GET",
      headers: {
        "Authorization": "Token " + apiKey,
        "Accept": "application/json"
      },
      signal: controller.signal
    });
    const raw = await response.text();
    let payload;
    try { payload = JSON.parse(raw); }
    catch {
      return {
        success: false,
        status: response.status,
        contentType: response.headers.get("content-type") || null,
        message: "Provider returned a non-JSON response."
      };
    }
    if (!response.ok) {
      return {
        success: false,
        status: response.status,
        message: typeof payload?.message === "string" ? payload.message.slice(0, 240) :
          typeof payload?.error === "string" ? payload.error.slice(0, 240) : "Provider rejected the read-only request."
      };
    }
    const records = recordsFrom(payload, kind);
    return {
      success: true,
      status: response.status,
      topLevelKeys: payload && typeof payload === "object" ? Object.keys(payload).slice(0, 30) : [],
      recordCount: records ? records.length : null,
      pagination: cleanPagination(payload?.meta, page),
      fields: records ? inspect(records) : [],
      sampleRecords: records ? records.slice(0, 30).map(record => kind === "campaigns" ? ({ id: record?.id ?? null, name: typeof record?.name === "string" ? record.name.slice(0, 140) : null, domain: typeof record?.domain === "string" ? record.domain.slice(0, 120) : null, access_status: typeof record?.access_status === "string" ? record.access_status.slice(0, 60) : null, deeplink_allowed: typeof record?.deeplink_allowed === "boolean" ? record.deeplink_allowed : null }) : ({ id: record?.id ?? null, campaign_id: record?.campaign_id ?? null, campaign_name: typeof record?.campaign_name === "string" ? record.campaign_name.slice(0, 140) : null, status: typeof record?.status === "string" ? record.status.slice(0, 60) : null })) : [],
      statusValueSamples: records ? {
        status: summarizeValues(records, "status"),
        access_status: summarizeValues(records, "access_status")
      } : {},
      productRelatedFieldCount: records ? inspect(records).filter(field => field.productRelated).length : 0,
      message: records ? "Authenticated read succeeded; bounded field metadata and sanitized sample values are reported." : "Authenticated, but response record structure was not recognised."
    };
  } catch (error) {
    return {
      success: false,
      message: error?.name === "AbortError" ? "Provider request timed out." : "Provider request failed.",
      errorName: typeof error?.name === "string" ? error.name : "UnknownError"
    };
  } finally {
    clearTimeout(timeout);
  }
}

function constantTimeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || !a || !b || a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}

export async function onRequestGet({ request, env }) {
  const auditToken = env.CUELINKS_AUDIT_ACCESS_TOKEN;
  const suppliedToken = request.headers.get("x-aqvero-audit-token") || "";
  if (typeof auditToken !== "string" || !auditToken.trim()) {
    return json({ success: false, message: "Private audit is not configured." }, 503);
  }
  if (!constantTimeEqual(suppliedToken, auditToken.trim())) {
    return json({ success: false, message: "Not found." }, 404);
  }
  const params = new URL(request.url).searchParams;
  const rawCampaignPage = params.get("campaign_page") || "1";
  const rawOfferPage = params.get("offer_page") || "1";
  if (!/^\d{1,4}$/.test(rawCampaignPage) || !/^\d{1,4}$/.test(rawOfferPage)) {
    return json({ success: false, message: "Invalid audit page." }, 400);
  }
  const campaignPage = Number(rawCampaignPage), offerPage = Number(rawOfferPage);
  if (campaignPage < 1 || campaignPage > 1000 || offerPage < 1 || offerPage > 1000) {
    return json({ success: false, message: "Invalid audit page." }, 400);
  }
  const apiKey = env.CUELINKS_FULL_ACCESS_API_KEY;
  if (typeof apiKey !== "string" || !apiKey.trim()) {
    return json({
      success: false,
      stage: "configuration",
      requiredSecret: "CUELINKS_FULL_ACCESS_API_KEY",
      message: "Add the second Cuelinks API key as a Cloudflare Pages secret with this exact name, then redeploy."
    }, 503);
  }

  const [offers, campaigns] = await Promise.all([
    probe(apiKey.trim(), "offers.json", "offers", offerPage),
    probe(apiKey.trim(), "campaigns.json", "campaigns", campaignPage)
  ]);
  return json({
    success: offers.success || campaigns.success,
    auditType: "read-only-private",
    inspectedPages: { offers: offerPage, campaigns: campaignPage },
    credential: "CUELINKS_FULL_ACCESS_API_KEY",
    offers,
    campaigns,
    conclusion: offers.success || campaigns.success
      ? "The second key authenticated against at least one existing read endpoint. Product-feed access is not established unless product-level fields appear in the returned schema or Cuelinks supplies a dedicated catalogue endpoint."
      : "The second key did not authenticate successfully against the existing read endpoints. Check that the secret contains the intended key and that the key is active."
  });
}
