/**
 * Safe Trackier response inspection. Exposes field paths and types only;
 * never returns campaign values, tracking URLs, or credentials.
 */
function inspect(value, prefix = "", depth = 0, fields = new Map()) {
  if (depth > 5 || value === null || value === undefined) return fields;
  if (Array.isArray(value)) {
    const path = prefix || "$";
    fields.set(path, "array");
    const sample = value.find(item => item !== null && item !== undefined);
    if (sample !== undefined) inspect(sample, path + "[]", depth + 1, fields);
    return fields;
  }
  if (typeof value === "object") {
    for (const [key, child] of Object.entries(value).slice(0, 150)) {
      const path = prefix ? prefix + "." + key : key;
      const type = child === null ? "null" : Array.isArray(child) ? "array" : typeof child;
      fields.set(path, type);
      if (child && typeof child === "object") inspect(child, path, depth + 1, fields);
    }
    return fields;
  }
  if (prefix) fields.set(prefix, typeof value);
  return fields;
}

export function summarizeTrackierResponse(payload) {
  const fields = [...inspect(payload).entries()]
    .slice(0, 300)
    .map(([path, type]) => ({
      path,
      type,
      relevantToEligibility: /approv|status|active|start|end|date|country|geo|device|platform|os|target|category|vertical|payout|commission|url|link|campaign.?id|advertiser/i.test(path)
    }));
  const candidates = [
    payload?.data,
    payload?.campaigns,
    payload?.results,
    payload?.data?.campaigns,
    payload?.data?.results,
    payload?.data?.data
  ];
  const records = candidates.find(Array.isArray) || null;
  return {
    topLevelKeys: payload && typeof payload === "object"" ? Object.keys(payload).slice(0, 30) : [],
    campaignCountOnPage: records ? records.length : null,
    fieldCount: fields.length,
    fields
  };
}
