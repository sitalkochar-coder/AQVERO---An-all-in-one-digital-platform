/**
 * AQVERO Cuelinks commercial capability audit.
 * Read-only, page-at-a-time aggregation. Never returns campaign names, domains,
 * advertiser URLs, image URLs, tracking URLs, credentials or raw records.
 * Protected by a dedicated temporary audit token.
 */
const HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff"
};
function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: HEADERS });
}
async function tokenMatches(received, expected) {
  if (typeof received !== "string" || typeof expected !== "string" ||
      !received || !expected || received.length > 512 || expected.length > 512) return false;
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(received)),
    crypto.subtle.digest("SHA-256", enc.encode(expected))
  ]);
  const aa = new Uint8Array(a), bb = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < aa.length; i++) diff |= aa[i] ^ bb[i];
  return diff === 0;
}
function label(value, max = 80) {
  if (value === null || value === undefined || value === "") return "(missing)";
  return String(value).replace(/[\\u0000-\\u001f\\u007f]/g, "").slice(0, max) || "(blank)";
}
function addCount(target, key, amount = 1) {
  const k = label(key);
  target[k] = (target[k] || 0) + amount;
}
function numeric(value) {
  if (value === null || value === undefined || value === "") return null;
  const cleaned = String(value).replace(/,/g, "").trim();
  const match = cleaned.match(/-?\\d+(?:\\.\\d+)?/);
  if (!match) return null;
  const n = Number(match[0]);
  return Number.isFinite(n) ? n : null;
}
function newMetric() { return { count: 0, numericCount: 0, sum: 0, min: null, max: null }; }
function addMetric(target, key, value) {
  const k = label(key, 120);
  const m = target[k] || (target[k] = newMetric());
  m.count++;
  const n = numeric(value);
  if (n !== null) {
    m.numericCount++; m.sum += n;
    m.min = m.min === null ? n : Math.min(m.min, n);
    m.max = m.max === null ? n : Math.max(m.max, n);
  }
}
function getRecords(payload, type) {
  return Array.isArray(payload?.data) ? payload.data :
    Array.isArray(payload?.[type]) ? payload[type] :
    Array.isArray(payload?.data?.[type]) ? payload.data[type] : null;
}
function aggregate(records, type) {
  const result = {
    counts: {}, countries: {}, categories: {}, payout: {}, epc7d: {}, epc90d: {},
    campaignIds: [], offerCampaignCounts: {}, offers: {}
  };
  const ids = new Set();
  for (const r of records) {
    if (!r || typeof r !== "object") continue;
    if (type === "campaigns") {
      addCount(result.counts, "access_status", r.access_status);
      addCount(result.counts, "campaign_type", r.campaign_type);
      addCount(result.counts, "deeplink_allowed", String(r.deeplink_allowed));
      addCount(result.counts, "cashback_publishers_allowed", String(r.cashback_publishers_allowed));
      addCount(result.counts, "social_media_publishers_allowed", String(r.social_media_publishers_allowed));
      addCount(result.counts, "sub_ids_allowed", String(r.sub_ids_allowed));
      addCount(result.counts, "missing_transactions_accepted", String(r.missing_transactions_accepted));
      addCount(result.counts, "is_featured", String(r.is_featured));
      addCount(result.counts, "reporting_type", r.reporting_type);
      const currency = label(r.payout_currency, 24);
      const payoutType = label(r.payout_type, 40);
      addMetric(result.payout, currency + " | " + payoutType, r.payout);
      addMetric(result.epc7d, currency, r.epc_7d);
      addMetric(result.epc90d, currency, r.epc_90d);
      if (Array.isArray(r.countries)) for (const c of r.countries) {
        if (c && typeof c === "object") addCount(result.countries, label(c.iso, 8) + " — " + label(c.name, 60));
      }
      if (Array.isArray(r.categories)) for (const c of r.categories) {
        if (c && typeof c === "object") addCount(result.categories, c.name);
      }
      if (r.id !== null && r.id !== undefined) ids.add(String(r.id));
    } else {
      addCount(result.offers, "status", r.status);
      addCount(result.offers, "offer_type", r.offer_type);
      addCount(result.offers, "coupon_code_present", r.coupon_code ? "yes" : "no");
      const start = Date.parse(r.start_date);
      const end = Date.parse(r.end_date);
      const now = Date.now();
      const dateState = Number.isFinite(start) && Number.isFinite(end)
        ? (now < start ? "not_started" : now > end ? "expired" : "within_date_window")
        : "date_unparseable";
      addCount(result.offers, "date_window", dateState);
      const campaignId = r.campaign_id === null || r.campaign_id === undefined ? "" : String(r.campaign_id);
      if (campaignId) {
        result.offerCampaignCounts[campaignId] = (result.offerCampaignCounts[campaignId] || 0) + 1;
      } else addCount(result.offers, "campaign_id_missing", "yes");
    }
  }
  result.campaignIds = [...ids];
  return result;
}
export async function onRequestGet({ request, env }) {
  const expected = env.CUELINKS_AUDIT_ACCESS_TOKEN;
  const auth = request.headers.get("authorization") || "";
  const bearer = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!expected) return json({success:false,stage:"configuration",message:"Temporary audit access is not configured."},503);
  if (!await tokenMatches(bearer, expected)) return json({success:false,stage:"authorization",message:"Access denied."},401);
  const key = env.CUELINKS_API_KEY;
  if (typeof key !== "string" || !key.trim()) return json({success:false,stage:"configuration",message:"Cuelinks API key is not configured."},503);
  const url = new URL(request.url);
  const type = url.searchParams.get("type") || "offers";
  const page = Number(url.searchParams.get("page") || "1");
  if (!["offers","campaigns"].includes(type) || !Number.isInteger(page) || page < 1 || page > 10000)
    return json({success:false,stage:"input",message:"Use type=offers|campaigns and a positive page number."},400);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const endpoint = new URL("https://developers.cuelinks.com/pub_api/v3/" + type + ".json");
    endpoint.searchParams.set("page", String(page));
    const upstream = await fetch(endpoint.toString(), {
      headers:{Authorization:"Token " + key.trim(),Accept:"application/json"},
      signal:controller.signal
    });
    const raw = await upstream.text();
    let payload;
    try { payload = JSON.parse(raw); }
    catch { return json({success:false,stage:"provider-response",providerStatus:upstream.status,message:"Cuelinks returned a non-JSON response."},502); }
    if (!upstream.ok) return json({success:false,stage:"provider-error",providerStatus:upstream.status,message:"Cuelinks rejected the read-only request."},502);
    const records = getRecords(payload, type);
    if (!records) return json({success:false,stage:"response-shape",message:"Could not identify the record array."},502);
    const meta = payload?.meta && typeof payload.meta === "object" ? payload.meta : {};
    const totalPages = Number(meta.total_pages), total = Number(meta.total);
    const nextPage = meta.next_page == null ? null : Number(meta.next_page);
    if (!Number.isInteger(totalPages) || totalPages < 1 || !Number.isFinite(total) || total < 0 ||
        (nextPage !== null && (!Number.isInteger(nextPage) || nextPage < 1 || nextPage > totalPages)))
      return json({success:false,stage:"pagination-metadata",message:"Cuelinks pagination metadata is missing or invalid."},502);
    return json({
      success:true,type,page:Number(meta.page)||page,total,totalPages,nextPage,
      recordCount:records.length,aggregate:aggregate(records,type),
      note:"Aggregated capability statistics only; no campaign-level names, domains, URLs or raw records are returned."
    });
  } catch(error) {
    return json({success:false,stage:error?.name==="AbortError"?"timeout":"network",
      message:error?.name==="AbortError"?"Cuelinks request timed out.":"Cuelinks request failed."},502);
  } finally { clearTimeout(timeout); }
}
