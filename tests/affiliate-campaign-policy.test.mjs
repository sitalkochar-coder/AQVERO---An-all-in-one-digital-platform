import test from "node:test";
import assert from "node:assert/strict";
import {
  getCampaignRefreshState,
  isApprovedCampaignEligible,
  CAMPAIGN_POLICY_INTERVALS,
  detectCampaignDevice,
  selectEligibleCampaign
} from "../functions/lib/affiliate-campaign-policy.mjs";

const now = Date.parse("2026-12-16T12:00:00.000Z");
const validCampaign = {
  campaignId: "verified-campaign-1",
  provider: "verified-provider",
  category: "fashion",
  approved: true,
  active: true,
  countries: ["IN", "US"],
  devices: ["mobile", "desktop"],
  startsAt: "2026-12-01T00:00:00.000Z",
  endsAt: "2027-01-01T00:00:00.000Z",
  verifiedAt: "2026-12-16T06:00:00.000Z",
  destinationUrl: "https://retailer.example/item"
};

test("campaign refresh is due after 12 hours and stale after 24 hours", () => {
  assert.equal(CAMPAIGN_POLICY_INTERVALS.refreshAfterMs, 12 * 60 * 60 * 1000);
  assert.equal(getCampaignRefreshState("2026-12-16T06:00:00.000Z", now), "fresh");
  assert.equal(getCampaignRefreshState("2026-12-16T00:00:00.000Z", now), "refresh-due");
  assert.equal(getCampaignRefreshState("2026-12-15T11:59:59.000Z", now), "stale");
  assert.equal(getCampaignRefreshState("not-a-date", now), "stale");
});

test("only explicitly approved, active, fresh campaigns matching country and device qualify", () => {
  assert.equal(isApprovedCampaignEligible(validCampaign, { country: "in", device: "mobile" }, now), true);
  assert.equal(isApprovedCampaignEligible(validCampaign, { country: "GB", device: "mobile" }, now), false);
  assert.equal(isApprovedCampaignEligible(validCampaign, { country: "IN", device: "tablet" }, now), false);
  assert.equal(isApprovedCampaignEligible({ ...validCampaign, approved: false }, { country: "IN", device: "mobile" }, now), false);
  assert.equal(isApprovedCampaignEligible({ ...validCampaign, active: false }, { country: "IN", device: "mobile" }, now), false);
  assert.equal(isApprovedCampaignEligible({ ...validCampaign, verifiedAt: "2026-12-15T11:59:59.000Z" }, { country: "IN", device: "mobile" }, now), false);
  assert.equal(isApprovedCampaignEligible({ ...validCampaign, destinationUrl: "http://retailer.example/item" }, { country: "IN", device: "mobile" }, now), false);
  assert.equal(isApprovedCampaignEligible({ ...validCampaign, countries: ["US"] }, { country: "IN", device: "mobile" }, now), false);
  assert.equal(isApprovedCampaignEligible(validCampaign, { country: "IN" }, now), false);
  assert.equal(isApprovedCampaignEligible(null, { country: "IN", device: "mobile" }, now), false);
});

test("device classification is best-effort and fails closed for unknown agents", () => {
  assert.equal(detectCampaignDevice("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148", ""), "mobile");
  assert.equal(detectCampaignDevice("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)", "?0"), "tablet");
  assert.equal(detectCampaignDevice("Mozilla/5.0 (Windows NT 10.0; Win64; x64)", "?0"), "desktop");
  assert.equal(detectCampaignDevice("", ""), null);
});

test("campaign fallback prefers primary, then related, then best eligible fallback", () => {
  const related = { ...validCampaign, campaignId: "related", category: "accessories", priority: 2 };
  const primary = { ...validCampaign, campaignId: "primary", category: "fashion", priority: 1 };
  const broad = { ...validCampaign, campaignId: "broad", category: "finance", priority: 99 };
  const context = { country: "IN", device: "mobile" };
  assert.equal(selectEligibleCampaign([broad, related, primary], context, {
    category: "fashion", relatedCategories: ["accessories"]
  }, now).campaignId, "primary");
  assert.equal(selectEligibleCampaign([broad, related], context, {
    category: "fashion", relatedCategories: ["accessories"]
  }, now).campaignId, "related");
  assert.equal(selectEligibleCampaign([broad], context, {
    category: "fashion", relatedCategories: ["accessories"]
  }, now).campaignId, "broad");
  assert.equal(selectEligibleCampaign([{ ...broad, approved: false }], context, {}, now), null);
});
