import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../functions/_middleware.js", import.meta.url), "utf8");
const moduleUrl = "data:text/javascript;base64," + Buffer.from(source).toString("base64");
const { isAqveroXHost, onRequest } = await import(moduleUrl);

test("only the exact X production hostname selects the X profile", () => {
  assert.equal(isAqveroXHost("x.aqvero.in"), true);
  assert.equal(isAqveroXHost("X.AQVERO.IN"), true);
  assert.equal(isAqveroXHost("aqvero.in"), false);
  assert.equal(isAqveroXHost("www.aqvero.in"), false);
  assert.equal(isAqveroXHost("aqvero-x.pages.dev"), false);
  assert.equal(isAqveroXHost("notx.aqvero.in"), false);
  assert.equal(isAqveroXHost("x.aqvero.in.attacker.example"), false);
  assert.equal(isAqveroXHost(""), false);
});

async function renderForHost(hostname) {
  const request = new Request("https://" + hostname + "/");
  const response = await onRequest({
    request,
    next: async () => new Response("<!doctype html><html><head></head><body>Home</body></html>", {
      status: 200,
      headers: { "content-type": "text/html; charset=utf-8" }
    })
  });
  return { response, html: await response.text() };
}

test("X marker is applied only to x.aqvero.in HTML responses", async () => {
  const x = await renderForHost("x.aqvero.in");
  assert.equal(x.response.headers.get("x-aqvero-experience"), "x");
  assert.match(x.html, /<html data-aqvero-experience="x">/);

  for (const host of ["aqvero.in", "www.aqvero.in", "aqvero-x.pages.dev"]) {
    const main = await renderForHost(host);
    assert.equal(main.response.headers.get("x-aqvero-experience"), "main");
    assert.doesNotMatch(main.html, /data-aqvero-experience="x"/);
  }
});
