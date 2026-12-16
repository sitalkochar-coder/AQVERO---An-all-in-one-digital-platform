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
    if (new URL(destination).protocol !== "https:") return false;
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
