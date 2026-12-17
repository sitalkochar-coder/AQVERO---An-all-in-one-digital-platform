/**
 * AQVERO Smart Shop: read-only Cuelinks offer feed.
 * Uses the separately verified CUELINKS_FULL_ACCESS_API_KEY secret.
 * Exposes only promotional metadata; never returns tracking URLs or credentials.\n * Affiliate redirects require an explicit publisher-approved campaign allowlist.
 */
const HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "public, max-age=300, s-maxage=300",
  "x-content-type-options": "nosniff"
};

function reply(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: HEADERS });
}

function cleanText(value, max = 240) {
  return typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, "").slice(0, max) : null;
}

function cleanNumber(value, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  if (typeof value !== "number" && !(typeof value === "string" && value.trim() !== "")) return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= min && number <= max ? number : null;
}

function cleanCategories(value) {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 12).map(item => ({
    id: cleanNumber(item?.id, { min: 1 }),
    name: cleanText(item?.name, 100)
  })).filter(item => item.name);
}

function approvedCampaignIds(env) {
  return new Set(String(env.CUELINKS_APPROVED_CAMPAIGN_IDS || "").split(",").map(value => value.trim()).filter(value => /^\d{1,16}$/.test(value)));
}

function cleanOffer(record, approvedIds) {
  if (!record || typeof record !== "object" || Array.isArray(record)) return null;
  return {
    id: cleanNumber(record.id, { min: 1 }),
    title: cleanText(record.title, 180),
    description: cleanText(record.description, 500),
    offerType: cleanText(record.offer_type, 60),
    campaignId: cleanNumber(record.campaign_id, { min: 1 }),
    publisherApproved: approvedIds.has(String(record.campaign_id || "")),
    campaignName: cleanText(record.campaign_name, 140),
    categories: cleanCategories(record.categories),
    couponCode: cleanText(record.coupon_code, 80),
    originalPrice: cleanNumber(record.original_price),
    discountPrice: cleanNumber(record.discount_price),
    percentOff: cleanNumber(record.percent_off, { max: 100 }),
    shippingCharge: cleanNumber(record.shipping_charge),
    status: cleanText(record.status, 40),
    startDate: cleanText(record.start_date, 40),
    endDate: cleanText(record.end_date, 40),
    updatedAt: cleanText(record.updated_at, 40)
  };
}

export async function onRequestGet({ request, env }) {
  const key = env.CUELINKS_FULL_ACCESS_API_KEY;
  if (typeof key !== "string" || !key.trim()) {
    return reply({ success: false, message: "Offer feed is not configured." }, 503);
  }

  const url = new URL(request.url);
  const rawPage = url.searchParams.get("page") || "1";
  if (!/^\d{1,4}$/.test(rawPage)) return reply({ success: false, message: "Invalid offer page." }, 400);
  const page = Number(rawPage);
  if (!Number.isInteger(page) || page < 1 || page > 1000) return reply({ success: false, message: "Invalid offer page." }, 400);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const upstream = await fetch("https://developers.cuelinks.com/pub_api/v3/offers.json?page=" + page + "&per_page=30", {
      method: "GET",
      headers: { "Authorization": "Token " + key.trim(), "Accept": "application/json" },
      signal: controller.signal
    });
    let payload;
    try { payload = await upstream.json(); }
    catch { return reply({ success: false, message: "Cuelinks returned an unreadable response." }, 502); }
    if (!upstream.ok) {
      return reply({ success: false, providerStatus: upstream.status, message: "Cuelinks did not return promotional offers." }, 502);
    }
    const approvedIds = approvedCampaignIds(env);
    const records = Array.isArray(payload?.data) ? payload.data :
      Array.isArray(payload?.offers) ? payload.offers :
      Array.isArray(payload?.data?.offers) ? payload.data.offers : null;
    if (!records) return reply({ success: false, message: "Cuelinks offer response format was not recognised." }, 502);
    return reply({
      success: true,
      source: "Cuelinks",
      dataType: "promotional-offers-not-product-catalogue",
      offers: records.map(record => cleanOffer(record, approvedIds)).filter(offer => offer && offer.id && offer.title),
      pagination: payload?.meta && typeof payload.meta === "object" ? {
        page: Number(payload.meta.page) || page,
        perPage: Number(payload.meta.per_page) || records.length,
        total: Number(payload.meta.total) || null,
        totalPages: Number(payload.meta.total_pages) || null,
        nextPage: Number(payload.meta.next_page) || null
      } : { page, perPage: records.length, total: null, totalPages: null, nextPage: null },
      disclosure: "Promotional offer metadata only. Product prices, availability and delivery are not verified by this feed. Partner links are enabled only for campaign IDs explicitly approved for this publisher."
    });
  } catch (error) {
    return reply({
      success: false,
      message: error?.name === "AbortError" ? "Cuelinks offer request timed out." : "Cuelinks offer request failed."
    }, 502);
  } finally {
    clearTimeout(timeout);
  }
}
