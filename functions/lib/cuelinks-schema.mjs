/**
 * Schema-only inspection for Cuelinks responses.
 * Never returns record values, destinations, credentials, or advertiser data.
 */
function inspectShape(value, prefix = "", depth = 0, output = new Map()) {
  if (depth > 4 || value === null || value === undefined) return output;
  if (Array.isArray(value)) {
    const path = prefix || "$";
    output.set(path, "array");
    const first = value.find(item => item !== null && item !== undefined);
    if (first !== undefined) inspectShape(first, path + "[]", depth + 1, output);
    return output;
  }
  if (typeof value === "object") {
    for (const [key, child] of Object.entries(value).slice(0, 100)) {
      const path = prefix ? prefix + "." + key : key;
      output.set(path, child === null ? "null" : Array.isArray(child) ? "array" : typeof child);
      if (child && typeof child === "object") inspectShape(child, path, depth + 1, output);
    }
    return output;
  }
  if (prefix) output.set(prefix, typeof value);
  return output;
}

export function summarizeCuelinksRecords(records) {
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
    eligibilityRelevantField: /approv|access_status|status|active|start|end|date|country|geo|device|platform|os|target|category|vertical|campaign.?id/i.test(path),
    urlLikeField: /url|link|href|image/i.test(path)
  }));
  return {
    recordsInspected: Math.min((records || []).length, 30),
    fieldCount: entries.length,
    fields: entries
  };
}
