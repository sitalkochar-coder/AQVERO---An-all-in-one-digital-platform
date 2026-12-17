import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../functions/api/ajio/deeplink.js", import.meta.url), "utf8");
const moduleUrl = "data:text/javascript;base64," + Buffer.from(source).toString("base64");
const { onRequestPost } = await import(moduleUrl);
const env = { AJIO_TRACKIER_API_KEY: "test-trackier-key" };
let upstreamCalls = 0;
const originalFetch = globalThis.fetch;

async function invoke(url) {
  return onRequestPost({
    request: new Request("https://aqvero.test/api/ajio/deeplink", {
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
    throw new Error("Invalid destination must not reach Trackier");
  };

  for (const badUrl of [
    "http://ajio.com/product",
    "https://ajio.com.evil.example/product",
    "https://evil-ajio.com/product",
    "https://user:pass@ajio.com/product",
    "ftp://ajio.com/product",
    "not-a-url"
  ]) {
    const response = await invoke(badUrl);
    assert.equal(response.status, 400, "must reject unsafe destination: " + badUrl);
  }
  assert.equal(upstreamCalls, 0, "invalid destinations must never reach Trackier");

  globalThis.fetch = async (url, options) => {
    upstreamCalls++;
    if (String(url).includes("/publisher/campaigns")) {
      return new Response(JSON.stringify({ campaigns: [{ id: 1, title: "AJIO ACE PROGRAM" }] }), {
        status: 200, headers: { "content-type": "application/json" }
      });
    }
    assert.equal(options.method, "POST");
    const body = JSON.parse(options.body);
    assert.equal(body.deeplinks[0].url, "https://www.ajio.com/product?id=123");
    return new Response(JSON.stringify({ data: { tracking_url: "https://trackier.example/click/123" } }), {
      status: 200, headers: { "content-type": "application/json" }
    });
  };

  const response = await invoke("https://www.ajio.com/product?id=123");
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.success, true);
  assert.equal(payload.deeplink, "https://trackier.example/click/123");
  assert.equal(upstreamCalls, 2);

  console.log("AJIO deeplink safety tests passed (AJIO HTTPS allowlist and no upstream calls for invalid destinations).");
} finally {
  globalThis.fetch = originalFetch;
}
