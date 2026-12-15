/**
 * AQVERO Cuelinks read-only data schema audit.
 * Protected by a separate audit token; the Cuelinks API key remains server-side.
 * Returns field names/types and presence counts only, never raw affiliate URLs.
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
function inspect(records) {
  const fields = new Map();
  function walk(value, prefix, depth, recordIndex) {
    if (depth > 4 || value === null || value === undefined) return;
    if (Array.isArray(value)) {
      add(prefix || "$", "array", recordIndex, value.length > 0);
      if (value.length) {
        const first = value.find(v => v !== null && v !== undefined);
        if (first !== undefined) walk(first, (prefix || "$") + "[]", depth + 1, recordIndex);
      }
      return;
    }
    if (typeof value === "object") {
      for (const [key, child] of Object.entries(value).slice(0, 120)) {
        const path = prefix ? prefix + "." + key : key;
        const type = child === null ? "null" : Array.isArray(child) ? "array" : typeof child;
        add(path, type, recordIndex, child !== null && child !== undefined);
        if (child && typeof child === "object") walk(child, path, depth + 1, recordIndex);
      }
      return;
    }
    if (prefix) add(prefix, typeof value, recordIndex, true);
  }
  function add(path, type, recordIndex, present) {
    if (!path || /tracking_url|affiliate_url|deep_link|click_url/i.test(path)) return;
    let item = fields.get(path);
    if (!item) {
      item = { path, types: new Set(), recordsPresent: new Set(), possibleProductField: /product|sku|gtin|ean|upc|brand|image|price|currency|merchant|retailer|catalog|availability|stock|item|variant|model/i.test(path) };
      fields.set(path, item);
    }
    item.types.add(type);
    if (present) item.recordsPresent.add(recordIndex);
  }
  (records || []).forEach((record, i) => walk(record, "", 0, i));
  return [...fields.values()].sort((a,b) => a.path.localeCompare(b.path)).slice(0,300).map(item => ({
    path: item.path, types: [...item.types].sort(),
    recordsPresent: item.recordsPresent.size,
    possibleProductField: item.possibleProductField
  }));
}
export async function onRequestGet({ request, env }) {
  const auditToken = env.CUELINKS_AUDIT_ACCESS_TOKEN;
  const supplied = request.headers.get("authorization") || "";
  const bearer = supplied.startsWith("Bearer ") ? supplied.slice(7) : "";
  if (!auditToken) return json({success:false,stage:"configuration",message:"Audit access is not configured."},503);
  if (!await tokenMatches(bearer, auditToken)) return json({success:false,stage:"authorization",message:"Access denied."},401);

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
    if (!upstream.ok) return json({success:false,stage:"provider-error",providerStatus:upstream.status,message:typeof payload?.message==="string"?payload.message.slice(0,240):"Cuelinks rejected the read-only request."},502);
    const records = Array.isArray(payload?.data)?payload.data:Array.isArray(payload?.[type])?payload[type]:Array.isArray(payload?.data?.[type])?payload.data[type]:null;
    if (!records) return json({success:false,stage:"response-shape",providerStatus:upstream.status,topLevelKeys:Object.keys(payload||{}).slice(0,20),message:"Could not identify the record array."},502);
    const meta = payload?.meta && typeof payload.meta==="object"?payload.meta:{};
    const totalPages = Number(meta.total_pages);
    const total = Number(meta.total);
    const nextPage = meta.next_page == null ? null : Number(meta.next_page);
    if (!Number.isInteger(totalPages) || totalPages < 1 || !Number.isFinite(total) || total < 0 ||
        (nextPage !== null && (!Number.isInteger(nextPage) || nextPage < 1 || nextPage > totalPages)))
      return json({success:false,stage:"pagination-metadata",message:"Cuelinks pagination metadata is missing or invalid. Audit stopped to avoid a false complete result."},502);
    return json({
      success:true,type,page:Number(meta.page)||page,perPage:Number(meta.per_page)||records.length,
      total,totalPages,nextPage,recordCount:records.length,fields:inspect(records),
      note:"Field structure and presence counts only. Field values, affiliate URLs and credentials are never returned."
    });
  } catch(error) {
    return json({success:false,stage:error?.name==="AbortError"?"timeout":"network",message:error?.name==="AbortError"?"Cuelinks request timed out.":"Cuelinks request failed."},502);
  } finally { clearTimeout(timeout); }
}
