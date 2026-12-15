/**
 * AQVERO Cuelinks read-only data schema audit.
 * Supports offers and campaigns. Returns field names/types and presence counts only.
 * Never returns credentials, raw records, or affiliate URLs/values.
 */
const HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff"
};
function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: HEADERS });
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
    path: item.path,
    types: [...item.types].sort(),
    recordsPresent: item.recordsPresent.size,
    possibleProductField: item.possibleProductField
  }));
}
function safeSamples(records, type) {
  const pick = (obj, keys) => {
    const out = {};
    for (const key of keys) {
      const value = obj?.[key];
      if (value === null || value === undefined) continue;
      if (typeof value === "string") {
        const clean = value.replace(/https?:\\/\\/[^\\s"'<>]+/gi, "[link omitted]").replace(/[\\r\\n\\t]+/g, " ").trim().slice(0, 260);
        if (clean) out[key] = clean;
      } else if (typeof value === "number" || typeof value === "boolean") out[key] = value;
      else if (key === "categories" && Array.isArray(value)) out.categories = value.slice(0, 8).map(x => typeof x === "string" ? x.slice(0,80) : ({name: typeof x?.name === "string" ? x.name.slice(0,80) : undefined, id: Number.isFinite(x?.id) ? x.id : undefined}));
      else if (key === "countries" && Array.isArray(value)) out.countries = value.slice(0, 12).map(x => ({name: typeof x?.name === "string" ? x.name.slice(0,80) : undefined, iso: typeof x?.iso === "string" ? x.iso.slice(0,8) : undefined}));
    }
    return out;
  };
  const keys = type === "offers"
    ? ["id","title","description","offer_type","campaign_id","campaign_name","coupon_code","categories","start_date","end_date","status"]
    : ["id","name","domain","campaign_type","access_status","categories","countries","deeplink_allowed","is_featured","payout","payout_currency","payout_type","cookie_duration"];
  return (records || []).slice(0,5).map(record => pick(record, keys));
}
export async function onRequestGet({ request, env }) {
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
    const upstream = await fetch(endpoint.toString(), {headers:{Authorization:"Token " + key.trim(),Accept:"application/json"},signal:controller.signal});
    const raw = await upstream.text();
    let payload;
    try { payload = JSON.parse(raw); } catch { return json({success:false,stage:"provider-response",providerStatus:upstream.status,message:"Cuelinks returned a non-JSON response."},502); }
    if (!upstream.ok) return json({success:false,stage:"provider-error",providerStatus:upstream.status,message:typeof payload?.message==="string"?payload.message.slice(0,240):"Cuelinks rejected the read-only request."},502);
    const records = Array.isArray(payload?.data)?payload.data:Array.isArray(payload?.[type])?payload[type]:Array.isArray(payload?.data?.[type])?payload.data[type]:null;
    if (!records) return json({success:false,stage:"response-shape",providerStatus:upstream.status,topLevelKeys:Object.keys(payload||{}).slice(0,20),message:"Could not identify the record array."},502);
    const meta = payload?.meta && typeof payload.meta==="object"?payload.meta:{};
    const includeSamples = url.searchParams.get("samples") === "1";\n    return json({success:true,type,page:Number(meta.page)||page,perPage:Number(meta.per_page)||records.length,total:Number(meta.total)||null,totalPages:Number(meta.total_pages)||null,nextPage:meta.next_page==null?null:Number(meta.next_page),recordCount:records.length,fields:inspect(records),...(includeSamples?{safeSamples:safeSamples(records,type)}:{}),note:includeSamples?"Only allowlisted descriptive fields are shown; links, URLs, credentials and raw records are omitted.":"Field structure and presence counts only. Field values and affiliate URLs are never returned."});
  } catch(error) {
    return json({success:false,stage:error?.name==="AbortError"?"timeout":"network",message:error?.name==="AbortError"?"Cuelinks request timed out.":"Cuelinks request failed."},502);
  } finally { clearTimeout(timeout); }
}
