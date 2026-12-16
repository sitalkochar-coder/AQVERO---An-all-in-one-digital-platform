import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const source=await readFile(new URL("../functions/api/_lib/diagnostic-auth.js",import.meta.url),"utf8");
const {requireDiagnosticAuth}=await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));
const secret="aqvero-test-token-with-at-least-24-characters";
async function check(env,authorization){return requireDiagnosticAuth(new Request("https://aqvero.test/private",{headers:authorization?{authorization}:{}}),env);}
assert.equal((await check({}, "Bearer "+secret)).status,503);
assert.equal((await check({AQVERO_DIAGNOSTIC_TOKEN:secret})).status,401);
assert.equal((await check({AQVERO_DIAGNOSTIC_TOKEN:secret},"Basic "+secret)).status,401);
assert.equal((await check({AQVERO_DIAGNOSTIC_TOKEN:secret},"Bearer token with spaces and sufficient length")).status,401);
assert.equal((await check({AQVERO_DIAGNOSTIC_TOKEN:secret},"Bearer wrong-token-with-more-than-24-chars")).status,401);
assert.equal(await check({AQVERO_DIAGNOSTIC_TOKEN:secret},"Bearer "+secret),null);
for(const path of ["functions/api/cuelinks/test.js","functions/api/cuelinks/offers.js","functions/api/cuelinks/affiliations.js","functions/api/cuelinks/link-test.js","functions/api/ajio/campaigns.js"]){
 const route=await readFile(new URL("../"+path,import.meta.url),"utf8");
 assert.match(route,/requireDiagnosticAuth/,path+" must require bearer authentication");
}
const reportHtml=await readFile(new URL("../functions/api/cuelinks/affiliations-report.js",import.meta.url),"utf8");
const reportClient=await readFile(new URL("../cuelinks-affiliations-report.js",import.meta.url),"utf8");
assert.match(reportHtml,/<input id="diagnosticToken" type="password"/,"affiliation report must request token in a password field");
assert.match(reportClient,/headers:\s*\{\s*['"]Authorization['"]\s*:\s*['"]Bearer ['"]\s*\+\s*tokenInput\.value/,"affiliation report must send bearer token");
assert.doesNotMatch(reportClient,/localStorage|sessionStorage/,"affiliation report must not persist diagnostic token");
console.log("Private provider diagnostic authentication tests passed.");
