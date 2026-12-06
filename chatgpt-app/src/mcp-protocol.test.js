import test from "node:test";
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createMcpServer } from "./worker.js";

test("MCP server lists the six public AQVERO tools and executes calls", async () => {
  const server = createMcpServer();
  const client = new Client({ name: "aqvero-protocol-test", version: "0.1.0" });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  try {
    await server.connect(serverTransport);
    await client.connect(clientTransport);
    const listed = await client.listTools();
    const names = listed.tools.map(tool => tool.name).sort();
    assert.deepEqual(names, [
      "calculate_compound_interest",
      "calculate_discount",
      "calculate_emi",
      "calculate_gst",
      "calculate_percentage",
      "convert_units"
    ]);
    const result = await client.callTool({
      name: "calculate_gst",
      arguments: { amount: 1000, rate: 18, mode: "exclusive" }
    });
    assert.equal(result.isError, undefined);
    assert.equal(result.structuredContent.gstAmount, 180);
    assert.equal(result.structuredContent.total, 1180);
  } finally {
    await client.close();
    await server.close();
  }
});
