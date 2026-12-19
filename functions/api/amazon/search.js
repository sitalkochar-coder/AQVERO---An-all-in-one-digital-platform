/**
 * AQVERO Smart Shop — server-side Amazon Creators API SearchItems proxy.
 * Secrets: AMAZON_CREATORS_CREDENTIAL_ID, AMAZON_CREATORS_CREDENTIAL_SECRET,
 * AMAZON_PARTNER_TAG (India). Optional per-market tags: AMAZON_PARTNER_TAG_US, etc.
 */
const HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff"
};
const MARKETS = {
  IN: ["www.amazon.in", "INR", "https://api.amazon.co.uk/auth/o2/token"],
  US: ["www.amazon.com", "USD", "https://api.amazon.com/auth/o2/token"],
  CA: ["www.amazon.ca", "CAD", "https://api.amazon.com/auth/o2/token"],
  GB: ["www.amazon.co.uk", "GBP", "https://api.amazon.co.uk/auth/o2/token"],
  DE: ["www.amazon.de", "EUR", "https://api.amazon.co.uk/auth/o2/token"],
  FR: ["www.amazon.fr", "EUR", "https://api.amazon.co.uk/auth/o2/token"],
  IT: ["www.amazon.it", "EUR", "https://api.amazon.co.uk/auth/o2/token"],
  ES: ["www.amazon.es", "EUR", "https://api.amazon.co.uk/auth/o2/token"],
  NL: ["www.amazon.nl", "EUR", "https://api.amazon.co.uk/auth/o2/token"],
  SG: ["www.amazon.sg", "SGD", "https://api.amazon.co.jp/auth/o2/token"],
  AU: ["www.amazon.com.au", "AUD", "https://api.amazon.co.jp/auth/o2/token"],
  AE: ["www.amazon.ae", "AED", "https://api.amazon.co.uk/auth/o2/token"]
};
const tokenCache = new Map();
function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: HEADERS });
}
function str(value, max = 120) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
function partnerTagFor(env, market) {
  const specific = env["AMAZON_PARTNER_TAG_" + market];
  if (typeof specific === "string" && specific.trim()) return specific.trim();
  return market === "IN" ? str(env.AMAZON_PARTNER_TAG, 100) : "";
}
async function accessToken(env, tokenUrl) {
  const cachedToken = tokenCache.get(tokenUrl);
  if (cachedToken && cachedToken.expires > Date.now() + 60000) {
    return cachedToken.value;
  }
  const response = await fetch(tokenUrl, {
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
  const data = await response.json().catch(() => ({}));
  if (!response.ok || typeof data.access_token !== "string") {
    const error = new Error("Amazon OAuth token request failed");
    error.status = response.status;
    throw error;
  }
  const token = {
    value: data.access_token,
    expires: Date.now() + Math.max(60, Number(data.expires_in) || 3600) * 1000
  };
  tokenCache.set(tokenUrl, token);
  return token.value;
}
function mapItem(item, domain, currency, tag) {
  const asin = str(item?.asin, 20);
  const title = str(item?.itemInfo?.title?.displayValue, 500);
  if (!asin || !title) return null;
  const listing = Array.isArray(item?.offersV2?.listings) ? item.offersV2.listings[0] : null;
  const money = listing?.price?.money;
  const rawImage = item?.images?.primary?.large?.url ||
    item?.images?.primary?.medium?.url || item?.images?.primary?.small?.url || "";
  let url = "";
  try {
    const candidate = new URL(item?.detailPageURL || "");
    if (candidate.protocol === "https:" && candidate.hostname === domain) {
      candidate.searchParams.set("tag", tag);
      url = candidate.toString();
    }
  } catch {}
  if (!url) url = "https://" + domain + "/dp/" + encodeURIComponent(asin) + "?tag=" + encodeURIComponent(tag);
  const amount = Number(money?.amount);
  const providerCurrency = str(money?.currency, 3).toUpperCase();
  const hasPrice = money?.amount !== undefined && Number.isFinite(amount) && amount > 0 &&
    providerCurrency === currency;
  let imageUrl = null;
  try {
    const image = new URL(rawImage);
    if (image.protocol === "https:" &&
        (image.hostname === "media-amazon.com" || image.hostname.endsWith(".media-amazon.com"))) {
      imageUrl = image.href;
    }
  } catch {}
  return {
    asin,
    title,
    imageUrl,
    price: hasPrice ? amount : null,
    currency: currency,
    displayPrice: hasPrice ? str(money?.displayAmount, 40) || null : null,
    availability: str(listing?.availability?.type, 40) || null,
    seller: str(listing?.merchantInfo?.name, 100) || null,
    url,
    priceVerified: hasPrice,
    availabilityVerified: Boolean(listing?.availability?.type)
  };
}
export async function onRequestPost({ request, env }) {
  const origin = request.headers.get("origin");
  if (!origin) {
    return json({ success: false, message: "A same-origin browser request is required." }, 403);
  }
  {
    try {
      if (new URL(origin).origin !== new URL(request.url).origin) {
        return json({ success: false, message: "Cross-site requests are not accepted." }, 403);
      }
    } catch {
      return json({ success: false, message: "Invalid request origin." }, 403);
    }
  }
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return json({ success: false, message: "Cross-site requests are not accepted." }, 403);
  }
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    return json({ success: false, message: "Send a JSON request." }, 415);
  }
  const credentialId = env.AMAZON_CREATORS_CREDENTIAL_ID;
  const credentialSecret = env.AMAZON_CREATORS_CREDENTIAL_SECRET;
  if (![credentialId, credentialSecret].every(value => typeof value === "string" && value.trim())) {
    return json({ success: false, message: "Amazon product search is not configured." }, 503);
  }
  let body;
  try {
    const raw = await request.text();
    if (raw.length > 4096) return json({ success: false, message: "Request is too large." }, 413);
    body = JSON.parse(raw);
  } catch {
    return json({ success: false, message: "Send a valid product search." }, 400);
  }
  const keywords = str(body?.keywords, 120);
  if (keywords.length < 2) return json({ success: false, message: "Enter at least two characters." }, 400);
  const market = str(body?.market, 2).toUpperCase() || "IN";
  const config = MARKETS[market];
  if (!config) return json({ success: false, message: "Amazon search is not enabled for this marketplace." }, 400);
  const [domain, currency, tokenUrl] = config;
  const partnerTag = partnerTagFor(env, market);
  if (!partnerTag) {
    return json({ success: false, message: "A marketplace-specific Amazon Associates Partner Tag is required." }, 400);
  }
  const itemCount = Math.max(1, Math.min(10, Number.parseInt(body?.itemCount, 10) || 10));
  const resources = [
    "images.primary.large",
    "images.primary.medium",
    "itemInfo.title",
    "itemInfo.byLineInfo",
    "offersV2.listings.price",
    "offersV2.listings.availability",
    "offersV2.listings.merchantInfo"
  ];
  try {
    const token = await accessToken(env, tokenUrl);
    const response = await fetch("https://creatorsapi.amazon/catalog/v1/searchItems", {
      method: "POST",
      headers: {
        "authorization": "Bearer " + token,
        "content-type": "application/json",
        "accept": "application/json",
        "x-marketplace": domain
      },
      body: JSON.stringify({
        keywords,
        searchIndex: "All",
        itemCount,
        itemPage: 1,
        marketplace: domain,
        partnerTag,
        resources
      }),
      signal: AbortSignal.timeout(18000)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 401) tokenCache.delete(tokenUrl);
      return json({
        success: false,
        message: response.status === 403
          ? "Amazon denied Creators API access. Check your qualifying sales and India marketplace approval."
          : response.status === 401
            ? "Amazon rejected the credentials or credential-region token endpoint."
            : response.status === 429
              ? "Amazon rate limit reached. Please wait and retry."
              : "Amazon product search is temporarily unavailable.",
        providerStatus: response.status
      }, response.status === 429 ? 429 : 502);
    }
    const rawItems = Array.isArray(data?.searchResult?.items) ? data.searchResult.items : [];
    const items = rawItems.map(item => mapItem(item, domain, currency, partnerTag)).filter(Boolean);
    return json({
      success: true,
      source: "Amazon Creators API",
      marketplace: market,
      totalResultCount: Number(data?.searchResult?.totalResultCount) || items.length,
      items,
      checkedAt: new Date().toISOString(),
      disclosure: "Amazon-provided product information. Prices and availability can change; confirm on Amazon. As an Amazon Associate AQVERO earns from qualifying purchases."
    });
  } catch (error) {
    return json({
      success: false,
      message: error?.name === "TimeoutError" || error?.name === "AbortError"
        ? "Amazon product search timed out. Please try again."
        : "Amazon Creators API could not be reached. Check credentials and account access.",
      providerStatus: Number.isInteger(error?.status) ? error.status : undefined
    }, 502);
  }
}
