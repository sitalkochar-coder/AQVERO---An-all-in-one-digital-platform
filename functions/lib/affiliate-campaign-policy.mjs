/**
 * Fail-closed policy for normalized AQVERO affiliate campaigns.
 * Provider adapters must explicitly establish approval, active status,
 * country/device eligibility and a verified HTTPS destination before use.
 */
const MAX_VERIFICATION_AGE_MS = 24 * 60 * 60 * 1000;
const REFRESH_INTERVAL_MS = 12 * 60 * 60 * 1000;

function validDate(value) {
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : null;
}

export function getCampaignRefreshState(verifiedAt, now = Date.now()) {
  const verified = validDate(verifiedAt);
  if (verified === null || verified > now) return "stale";
  const age = now - verified;
  if (age > MAX_VERIFICATION_AGE_MS) return "stale";
  return age >= REFRESH_INTERVAL_MS ? "refresh-due" : "fresh";
}

export function isApprovedCampaignEligible(campaign, context, now = Date.now()) {
  if (!campaign || typeof campaign !== "object" || !context || typeof context !== "object") return false;
  if (campaign.approved !== true || campaign.active !== true) return false;
  if (typeof campaign.campaignId !== "string" || !campaign.campaignId.trim()) return false;
  if (typeof campaign.provider !== "string" || !campaign.provider.trim()) return false;
  if (typeof campaign.category !== "string" || !campaign.category.trim()) return false;

  const destination = typeof campaign.destinationUrl === "string" ? campaign.destinationUrl : "";
  try {
    const parsed = new URL(destination);
    if (parsed.protocol !== "https:" || !parsed.hostname || parsed.username || parsed.password) return false;
  } catch {
    return false;
  }

  if (getCampaignRefreshState(campaign.verifiedAt, now) === "stale") return false;

  const startsAt = validDate(campaign.startsAt);
  const endsAt = validDate(campaign.endsAt);
  if (startsAt === null || endsAt === null || startsAt > now || endsAt <= now || endsAt <= startsAt) return false;

  const country = typeof context.country === "string" ? context.country.toUpperCase() : "";
  const device = typeof context.device === "string" ? context.device.toLowerCase() : "";
  if (!/^[A-Z]{2}$/.test(country) || !["mobile", "tablet", "desktop"].includes(device)) return false;

  const countries = Array.isArray(campaign.countries) ? campaign.countries : [];
  const devices = Array.isArray(campaign.devices) ? campaign.devices : [];
  if (!countries.some(code => typeof code === "string" && code.toUpperCase() === country)) return false;
  if (!devices.some(type => typeof type === "string" && type.toLowerCase() === device)) return false;

  return true;
}

export const CAMPAIGN_POLICY_INTERVALS = Object.freeze({
  refreshAfterMs: REFRESH_INTERVAL_MS,
  maximumVerificationAgeMs: MAX_VERIFICATION_AGE_MS
});

export function detectCampaignDevice(userAgent, mobileHint) {
  if (mobileHint === "?1" || mobileHint === "1") return "mobile";
  if (mobileHint === "?0" || mobileHint === "0") {
    // A desktop hint can include tablets, so inspect the user agent below.
  }
  const ua = typeof userAgent === "string" ? userAgent : "";
  if (!ua) return null;
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) return "tablet";
  if (/Mobi|iPhone|iPod|Windows Phone|Android.*Mobile/i.test(ua)) return "mobile";
  if (/Windows NT|Macintosh|X11|Linux x86_64|CrOS/i.test(ua)) return "desktop";
  return null;
}

export function selectEligibleCampaign(campaigns, context, options = {}, now = Date.now()) {
  if (!Array.isArray(campaigns)) return null;
  const eligible = campaigns.filter(campaign => isApprovedCampaignEligible(campaign, context, now));
  if (!eligible.length) return null;

  const primary = typeof options.category === "string" ? options.category.toLowerCase() : "";
  const related = Array.isArray(options.relatedCategories)
    ? options.relatedCategories.filter(value => typeof value === "string").map(value => value.toLowerCase())
    : [];
  const categories = [primary, ...related].filter(Boolean);
  for (const category of categories) {
    const matches = eligible.filter(campaign => campaign.category.toLowerCase() === category);
    if (matches.length) return rankCampaigns(matches)[0];
  }
  return rankCampaigns(eligible)[0];
}

function rankCampaigns(campaigns) {
  return [...campaigns].sort((a, b) => {
    const aRank = Number.isFinite(a.priority) ? a.priority : 0;
    const bRank = Number.isFinite(b.priority) ? b.priority : 0;
    return bRank - aRank || a.campaignId.localeCompare(b.campaignId);
  });
}
