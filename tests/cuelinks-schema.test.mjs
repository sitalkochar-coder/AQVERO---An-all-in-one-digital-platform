import test from "node:test";
import assert from "node:assert/strict";
import { summarizeCuelinksRecords } from "../functions/lib/cuelinks-schema.mjs";

test("Cuelinks schema inspector flags product and eligibility fields without values", () => {
  const result = summarizeCuelinksRecords([{
    id: 123,
    product: { sku: "SECRET-SKU", price: 99, image_url: "https://private.example/image.jpg" },
    approval_status: "approved",
    countries: ["IN"],
    supported_devices: ["mobile"],
    starts_at: "2026-01-01",
    ends_at: "2027-01-01",
    destination_url: "https://private.example/product"
  }]);
  const byPath = Object.fromEntries(result.fields.map(field => [field.path, field]));
  assert.equal(result.recordsInspected, 1);
  assert.equal(byPath["product.sku"].possibleProductField, true);
  assert.equal(byPath.approval_status.eligibilityRelevantField, true);
  assert.equal(byPath.countries.array, undefined);
  assert.equal(byPath["countries[]"].eligibilityRelevantField, true);
  assert.equal(byPath.supported_devices.eligibilityRelevantField, true);
  assert.equal(byPath.starts_at.eligibilityRelevantField, true);
  assert.equal(byPath.destination_url.urlLikeField, true);
  const serialized = JSON.stringify(result);
  assert.ok(!serialized.includes("SECRET-SKU"));
  assert.ok(!serialized.includes("private.example"));
  assert.ok(!serialized.includes("approved"));
});

test("Cuelinks schema inspector handles empty and malformed inputs", () => {
  assert.equal(summarizeCuelinksRecords(null).fieldCount, 0);
  assert.equal(summarizeCuelinksRecords([]).recordsInspected, 0);
  assert.equal(summarizeCuelinksRecords([{ value: null }]).fields[0].types[0], "null");
});
