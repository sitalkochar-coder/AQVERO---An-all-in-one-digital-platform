import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../functions/_middleware.js", import.meta.url), "utf8");
const moduleUrl = "data:text/javascript;base64," + Buffer.from(source).toString("base64");
const { isAqveroXHost } = await import(moduleUrl);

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
