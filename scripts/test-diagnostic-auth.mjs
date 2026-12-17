import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../functions/api/_lib/diagnostic-auth.js", import.meta.url), "utf8");
const moduleUrl = "data:text/javascript;base64," + Buffer.from(source).toString("base64");
const { requireDiagnosticAuth } = await import(moduleUrl);
const secret = "aqvero-test-token-with-at-least-24-characters";

async function responseFor(env, authorization) {
  const headers = authorization ? { authorization } : {};
  return requireDiagnosticAuth(new Request("https://aqvero.test/api/private", { headers }), env);
}

let response = await responseFor({}, "Bearer " + secret);
assert.equal(response.status, 503, "missing server secret must fail closed");

response = await responseFor({ AQVERO_DIAGNOSTIC_TOKEN: secret });
assert.equal(response.status, 401, "missing bearer token must be rejected");
assert.equal(response.headers.get("cache-control"), "no-store");

response = await responseFor({ AQVERO_DIAGNOSTIC_TOKEN: secret }, "Basic " + secret);
assert.equal(response.status, 401, "non-Bearer authorization must be rejected");

response = await responseFor({ AQVERO_DIAGNOSTIC_TOKEN: secret }, "Bearer wrong-token-with-more-than-24-chars");
assert.equal(response.status, 401, "incorrect bearer token must be rejected");

response = await responseFor({ AQVERO_DIAGNOSTIC_TOKEN: secret }, "Bearer " + secret);
assert.equal(response, null, "correct bearer token must be accepted");

response = await responseFor({ AQVERO_DIAGNOSTIC_TOKEN: "short" }, "Bearer " + secret);
assert.equal(response.status, 503, "short server secret must fail closed");

const protectedRoutes = [
  "functions/api/cuelinks/test.js",
  "functions/api/cuelinks/offers.js",
  "functions/api/cuelinks/affiliations.js",
  "functions/api/cuelinks/link-test.js",
  "functions/api/ajio/campaigns.js"
];
for (const path of protectedRoutes) {
  const route = await readFile(new URL("../" + path, import.meta.url), "utf8");
  assert.match(route, /requireDiagnosticAuth/, path + " must import and call the shared guard");
}
console.log("Diagnostic authentication tests passed (fail-closed, missing, malformed, wrong and correct token; 5 protected routes).");
