/**
 * AQVERO Smart Shop — Amazon Creators API search proxy.
 * Required Cloudflare secrets:
 * AMAZON_CREATORS_CREDENTIAL_ID, AMAZON_CREATORS_CREDENTIAL_SECRET,
 * AMAZON_PARTNER_TAG. Never expose these values to the browser.
 *
 * India marketplace uses www.amazon.in; OAuth endpoint defaults to the
 * EU credential endpoint documented for India (api.amazon.co.uk).
 */
const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff"
};
const MARKETPLACES = {
  IN: { domain: "www.amazon.in", currency: "INR", token: "https://api.amazon.co.uk/auth/o2/token" },
  US: { domain: "www.amazon.com", currency: "USD", token: "https://api.amazon.com/auth/o2/token" },
  CA: { domain: "www.amazon.ca", currency: "CAD", token: "https://api.amazon.com/auth/o2/token" },
  MX: { domain: "www.amazon.com.mx", currency: "MXN", token: "https://api.amazon.com/auth/o2/token" },
  BR: { domain: "www.amazon.com.br", currency: "BRL", token: "https://api.amazon.com/auth/o2/token" },
  GB: { domain: "www.amazon.co.uk", currency: "GBP", token: "https://api.amazon.co.uk/auth/o2/token" },
  DE: { domain: "www.amazon.de", currency: "EUR", token: "https://api.amazon.co.uk/auth/o2/token" },
  FR: { domain: "www.amazon.fr", currency: "EUR", token: "https://api.amazon.co.uk/auth/o2/token" },
  IT: { domain: "www.amazon.it", currency: "EUR", token: "https://api.amazon.co.uk/auth/o2/token" },
  ES: { domain: "www.amazon.es", currency: "EUR", token: "https://api.amazon.co.uk/auth/o2/token" },
  NL: { domain: "www.amazon.nl", currency: "EUR", token: "https://api.amazon.co.uk/auth/o2/token" },
  SG: { domain: "www.amazon.sg", currency: "SGD", token: "https://api.amazon.co.jp/auth/o2/token" },
  AU: { domain: "www.amazon.com.au", currency: "AUD", token: "https://api.amazon.co.jp/auth/o2/token" },
  AE: { domain: "www.amazon.ae", currency: "AED", token: "https://api.amazon.co.uk/auth/o2/token" }
};
let tokenCache = { value: "", expiresAt: 0, endpoint: "" };
function reply(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}
function safeText(value, max = 120) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
async function getAccessToken(env, endpoint) {
  const now = Date.now();
  if (tokenCache.value && tokenCache.endpoint === endpoint && tokenCache.expiresAt > now + 60000) return tokenCache.value;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json", "accept": "application/json" },
    body: JSON.stringify({
      grant_type: "client_credentials",
      client_id: env.AMAZON_CREATORS_CREDENTIAL_ID.trim(),
      client_secret: env.AMAZON_CREATORS_CREDENTIAL_SECRET.trim(),
      scope: "creatorsapi::default"
    }),
    signal: AbortSignal.timeout(12000)
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || typeof payload.access_token !== "string") {
    const error = new Error("Amazon authentication failed");
    error.providerStatus = response.status;
    throw error;
  }
  tokenCache = {
    value: payload.access_token,
    endpoint,
    expiresAt: now + Math.max(60, Number(payload.expires_in) || 3600) * 1000
  };
  return tokenCache.value;
}
function marketTag(env, market) {\n  const specific = env["AMAZON_PARTNER_TAG_" + market];\n  return typeof specific === "string" && specific.trim() ? specific.trim() : market === "IN" ? (env.AMAZON_PARTNER_TAG || "").trim() : "";\n}\nfunction cleanItem(item, marketplace, partnerTag) {
  const title = safeText(item?.itemInfo?.title?.displayValue, 500);
  const asin = safeText(item?.asin, 20);
  if (!asin || !title) return null;
  const listing = Array.isArray(item?.offersV2?.listings) ? item.offersV2.listings[0] : null;
  const money = listing?.price?.money;
  const image = item?.images?.primary?.large?.url || item?.images?.primary?.medium?.url || item?.images?.primary?.small?.url || "";
  const detail = typeof item?.detailPageURL === "string" ? item.detailPageURL : "";
  let productUrl = "";
  try {
    const url = new URL(detail);
    if (url.protocol === "https:" && url.hostname === marketplace.domain) productUrl = url.toString();
  } catch {}
  if (!productUrl) productUrl = "https://" + marketplace.domain + "/dp/" + encodeURIComponent(asin) + "?tag=" + encodeURIComponent(partnerTag);
  return {
    asin, title,
    imageUrl: typeof image === "string" && image.startsWith("https://") && image.includes("media-amazon.com/") ? image : null,
    price: Number.isFinite(Number(money?.amount)) ? Number(money.amount) : null,
    currency: safeText(money?.currency, 3) || marketplace.currency,
    displayPrice: safeText(money?.displayAmount, 40) || null,
    availability: safeText(listing?.availability?.type, 40) || "NOT_RETURNED",
    seller: safeText(listing?.merchantInfo?.name, 100) || null,
    url: productUrl,
    priceVerified: Number.isFinite(Number(money?.amount)),
    availabilityVerified: Boolean(listing?.availability?.type)
  };
}
export async function onRequestPost({ request, env }) {
  const origin = request.headers.get("origin");
  if (origin) {
    try { if (new URL(origin).origin !== new URL(request.url).origin) return reply({ success: false, message: "Cross-site requests are not accepted." }, 403); }
    catch { return reply({ success: false, message: "Invalid request origin." }, 403); }
  }
  if (request.headers.get("sec-fetch-site") === "cross-site") return reply({ success: false, message: "Cross-site requests are not accepted." }, 403);
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) return reply({ success: false, message: "Send a JSON request." }, 415);
  const id = env.AMAZON_CREATORS_CREDENTIAL_ID;
  const secret = env.AMAZON_CREATORS_CREDENTIAL_SECRET;
  const partnerTag = marketTag(env, safeText(body?.market, 2).toUpperCase() || "IN");
  if (![id, secret].every(value => typeof value === "string" && value.trim())) {
    return reply({ success: false, message: "Amazon product search is not configured." }, 503);
  }
  let body;
  try {
    const raw = await request.text();
    if (raw.length > 4096) return reply({ success: false, message: "Request is too large." }, 413);
    body = JSON.parse(raw);
  } catch { return reply({ success: false, message: "Send a valid product search." }, 400); }
  const marketKey = safeText(body?.market, 2).toUpperCase() || "IN";\n  const partnerTag = marketTag(env, marketKey);\n  const keywords = safeText(body?.keywords, 120);
  if (keywords.length < 2) return reply({ success: false, message: "Enter at least two characters to search Amazon." }, 400);
  const marketKey = safeText(body?.market, 2).toUpperCase() || "IN";
  const marketplace = MARKETPLACES[marketKey];
  if (!marketplace) return reply({ success: false, message: "Amazon product search is not enabled for this marketplace yet." }, 400);\n  const partnerTag = marketTag(env, marketKey);\n  if (!partnerTag) return reply({ success: false, message: "A valid Amazon Associates Partner Tag must be configured for this marketplace before product links can be shown." }, 400);
  const itemCount = Math.max(1, Math.min(10, Number.parseInt(body?.itemCount, 10) || 10));
  const resources = [
    "images.primary.large", "images.primary.medium", "itemInfo.title",
    "itemInfo.byLineInfo", "offersV2.listings.price",
    "offersV2.listings.availability", "offersV2.listings.merchantInfo"
  ];
  try {
    const token = await getAccessToken(env, marketplace.token);
    const upstream = await fetch("https://creatorsapi.amazon/catalog/v1/searchItems", {
      method: "POST",
      headers: {
        "authorization": "Bearer " + token,
        "content-type": "application/json",
        "accept": "application/json",
        "x-marketplace": marketplace.domain
      },
      body: JSON.stringify({
        keywords,
        searchIndex: "All",
        itemCount,
        itemPage: 1,
        marketplace: marketplace.domain,
        partnerTag: partnerTag.trim(),
        resources
      }),
      signal: AbortSignal.timeout(18000)
    });
    const payload = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      if (upstream.status === 401) tokenCache = { value: "", expiresAt: 0, endpoint: "" };
      return reply({
        success: false,
        message: upstream.status === 403
          ? "Amazon denied Creators API access for this account or marketplace. Check API eligibility and regional access."
          : upstream.status === 401
            ? "Amazon authentication was rejected. Check the credential pair and credential region."
            : "Amazon product search is temporarily unavailable.",
        providerStatus: upstream.status
      }, upstream.status === 429 ? 429 : 502);
    }
    const rawItems = Array.isArray(payload?.searchResult?.items) ? payload.searchResult.items : [];
    const items = rawItems.map(item => cleanItem(item, marketplace, partnerTag)).filter(Boolean);
    return reply({
      success: true,
      source: "Amazon Creators API",
      marketplace: marketKey,
      totalResultCount: Number(payload?.searchResult?.totalResultCount) || items.length,
      items,
      disclosure: "Amazon-provided product information. Prices and availability can change; confirm on Amazon. As an Amazon Associate AQVERO earns from qualifying purchases."
    });
  } catch (error) {
    return reply({
      success: false,
      message: error?.name === "TimeoutError" || error?.name === "AbortError"
        ? "Amazon product search timed out. Please try again."
        : "Amazon product search could not connect. Check Creators API credentials and access.",
      providerStatus: Number.isInteger(error?.providerStatus) ? error.providerStatus : undefined
    }, 502);
  }
}
