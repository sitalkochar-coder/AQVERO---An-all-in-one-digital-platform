import test from "node:test";
import assert from "node:assert/strict";
import { summarizeTrackierResponse } from "../functions/lib/trackier-schema.mjs";

test("Trackier inspection reports campaign field paths and types without exposing values", () => {
  const summary = summarizeTrackierResponse({
    status: "success",
    data: [{
      campaign_id: 123,
      campaign_name: "Private brand name",
      approval_status: "approved",
      start_date: "2026-01-01",
      end_date: "2027-01-01",
      countries: ["IN"],
      devices: ["mobile"],
      tracking_url: "https://tracking.example/private"
    }]
  });
  assert.equal(summary.campaignCountOnPage, 1);
  const paths = summary.fields.map(field => field.path);
  assert.ok(paths.includes("data[].approval_status"));
  assert.ok(paths.includes("data[].countries[]"));
  assert.ok(summary.fields.find(field => field.path === "data[].approval_status").relevantToEligibility);
  const serialized = JSON.stringify(summary);
  assert.ok(!serialized.includes("Private brand name"));
  assert.ok(!serialized.includes("https://tracking.example/private"));
  assert.ok(!serialized.includes("approved"));
});

test("Trackier inspection handles alternate wrappers and malformed responses safely", () => {
  assert.equal(summarizeTrackierResponse({ campaigns: [{ id: 1 }] }).campaignCountOnPage, 1);
  assert.equal(summarizeTrackierResponse({ data: { results: [{ id: 2 }] } }).campaignCountOnPage, 1);
  assert.equal(summarizeTrackierResponse(null).campaignCountOnPage, null);
  assert.equal(summarizeTrackierResponse("unexpected").campaignCountOnPage, null);
});
