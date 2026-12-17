import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function loadModule(path) {
  const source = await readFile(new URL("../" + path, import.meta.url), "utf8");
  return import("data:text/javascript;base64," + Buffer.from(source).toString("base64"));
}
const { onRequestPost } = await loadModule("functions/api/cuelinks/convert.js");
const env = { CUELINKS_API_KEY: "test-server-key" };
let upstreamCalls = 0;
const originalFetch = globalThis.fetch;

async function invoke(url) {
  return onRequestPost({
    request: new Request("https://aqvero.test/api/cuelinks/convert", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url })
    }),
    env
  });
}

try {
  globalThis.fetch = async () => {
    upstreamCalls++;
    return new Response(JSON.stringify({
      affiliated: true,
      tracking_url: "https://clnk.in/test-affiliate"
    }), { status: 200, headers: { "content-type": "application/json" } });
  };

  for (const badUrl of [
    "http://tatacliq.com/product",
    "https://tatacliq.com.evil.example/product",
    "https://evil-tatacliq.com/product",
    "https://user:pass@tatacliq.com/product",
    "https://tatacliq.com:8443/product",
    "https://127.0.0.1/product",
    "not-a-url"
  ]) {
    const response = await invoke(badUrl);
    assert.equal(response.status, 400, "must reject unsafe destination: " + badUrl);
  }
  assert.equal(upstreamCalls, 0, "invalid destinations must never reach Cuelinks");

  let response = await invoke("https://www.tatacliq.com/product?id=123#details");
  assert.equal(response.status, 200);
  let payload = await response.json();
  assert.equal(payload.success, true);
  assert.equal(payload.affiliated, true);
  assert.equal(payload.trackingUrl, "https://clnk.in/test-affiliate");
  assert.equal(upstreamCalls, 1);

  globalThis.fetch = async () => new Response(JSON.stringify({
    affiliated: true,
    tracking_url: "https://attacker.example/steal"
  }), { status: 200, headers: { "content-type": "application/json" } });
  response = await invoke("https://tatacliq.com/product");
  payload = await response.json();
  assert.equal(payload.success, false, "unapproved redirect host must not be returned");
  assert.equal(payload.affiliated, false);

  console.log("Cuelinks conversion safety tests passed (destination allowlist, no SSRF on invalid URLs, tracking-host allowlist).");
} finally {
  globalThis.fetch = originalFetch;
}
