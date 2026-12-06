import test from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.js";

async function rpc(message) {
  const response = await worker.fetch(new Request("https://aqvero-test.example/mcp", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Accept": "application/json, text/event-stream"
    },
    body: JSON.stringify(message)
  }));
  const body = response.status === 202 ? null : await response.json();
  return { response, body };
}

test("health endpoint identifies AQVERO MCP Worker", async () => {
  const response = await worker.fetch(new Request("https://aqvero-test.example/health"));
  assert.equal(response.status, 200);
  assert.equal((await response.json()).status, "ok");
});

test("MCP initialize negotiates protocol and advertises tools capability", async () => {
  const { response, body } = await rpc({
    jsonrpc: "2.0", id: 1, method: "initialize",
    params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "test", version: "1" } }
  });
  assert.equal(response.status, 200);
  assert.equal(body.result.protocolVersion, "2025-03-26");
  assert.equal(body.result.capabilities.tools.listChanged, false);
  assert.equal(body.result.serverInfo.name, "aqvero-tools");
});

test("MCP tools/list advertises six AQVERO calculation tools", async () => {
  const { body } = await rpc({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} });
  assert.deepEqual(body.result.tools.map(x => x.name).sort(), [
    "calculate_compound_interest", "calculate_discount", "calculate_emi",
    "calculate_gst", "calculate_percentage", "convert_units"
  ]);
});

test("MCP tools/call returns structured GST calculation", async () => {
  const { body } = await rpc({
    jsonrpc: "2.0", id: 3, method: "tools/call",
    params: { name: "calculate_gst", arguments: { amount: 1000, rate: 18, mode: "exclusive" } }
  });
  assert.equal(body.result.structuredContent.gstAmount, 180);
  assert.equal(body.result.structuredContent.total, 1180);
  assert.equal(body.result.isError, undefined);
});

test("MCP tool errors are returned as tool errors, not server crashes", async () => {
  const { body } = await rpc({
    jsonrpc: "2.0", id: 4, method: "tools/call",
    params: { name: "calculate_discount", arguments: { price: 100, discountPercentage: 150 } }
  });
  assert.equal(body.result.isError, true);
  assert.match(body.result.content[0].text, /between 0 and 100/);
});

test("MCP notifications receive HTTP 202 without a response body", async () => {
  const { response } = await rpc({ jsonrpc: "2.0", method: "notifications/initialized", params: {} });
  assert.equal(response.status, 202);
});

test("unsupported path and methods are rejected", async () => {
  const missing = await worker.fetch(new Request("https://aqvero-test.example/nope"));
  assert.equal(missing.status, 404);
  const get = await worker.fetch(new Request("https://aqvero-test.example/mcp"));
  assert.equal(get.status, 405);
});
