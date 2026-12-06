import { callCalculationTool, toolDefinitions } from "./calculations.js";

const serverInfo = { name: "aqvero-tools", version: "0.1.0" };
const protocolVersions = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, MCP-Protocol-Version",
  "Access-Control-Expose-Headers": "MCP-Protocol-Version",
  "Vary": "Origin"
};

function jsonRpc(id, result) {
  return Response.json({ jsonrpc: "2.0", id, result }, {
    headers: { ...corsHeaders, "MCP-Protocol-Version": "2025-03-26" }
  });
}

function jsonRpcError(id, code, message) {
  return Response.json({ jsonrpc: "2.0", id: id ?? null, error: { code, message } }, {
    status: 200,
    headers: { ...corsHeaders, "MCP-Protocol-Version": "2025-03-26" }
  });
}

function textResult(value, isError = false) {
  const result = { content: [{ type: "text", text: typeof value === "string" ? value : JSON.stringify(value) }] };
  if (isError) result.isError = true;
  else result.structuredContent = value;
  return result;
}

async function handleRpc(message) {
  if (!message || typeof message !== "object" || Array.isArray(message) || message.jsonrpc !== "2.0" || typeof message.method !== "string") {
    return jsonRpcError(message?.id, -32600, "Invalid JSON-RPC request");
  }

  const hasId = Object.prototype.hasOwnProperty.call(message, "id");
  const id = message.id;

  if (message.method === "notifications/initialized" || message.method.startsWith("notifications/")) {
    return new Response(null, { status: 202, headers: corsHeaders });
  }

  if (message.method === "initialize") {
    const requested = message.params?.protocolVersion;
    const negotiated = protocolVersions.includes(requested) ? requested : "2025-03-26";
    return Response.json({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: negotiated,
        capabilities: { tools: { listChanged: false } },
        serverInfo,
        instructions: "AQVERO provides free arithmetic and unit-conversion utilities. State assumptions and units clearly. GST is arithmetic only, not tax advice. EMI is an estimate and excludes lender fees."
      }
    }, { headers: { ...corsHeaders, "MCP-Protocol-Version": negotiated } });
  }

  if (!hasId) return new Response(null, { status: 202, headers: corsHeaders });
  if (message.method === "ping") return jsonRpc(id, {});
  if (message.method === "tools/list") return jsonRpc(id, { tools: toolDefinitions });

  if (message.method === "tools/call") {
    const name = message.params?.name;
    const args = message.params?.arguments ?? {};
    if (typeof name !== "string" || !args || typeof args !== "object" || Array.isArray(args)) {
      return jsonRpcError(id, -32602, "Invalid tool name or arguments");
    }
    try {
      const result = callCalculationTool(name, args);
      return jsonRpc(id, textResult(result));
    } catch (error) {
      return jsonRpc(id, textResult(error instanceof Error ? error.message : "Invalid tool input", true));
    }
  }

  return jsonRpcError(id, -32601, "Method not found");
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
    if (url.pathname === "/health" && request.method === "GET") {
      return Response.json({ service: "AQVERO ChatGPT tools", status: "ok", version: serverInfo.version }, { headers: corsHeaders });
    }
    if (url.pathname !== "/mcp") return Response.json({ error: "Not found" }, { status: 404, headers: corsHeaders });
    if (request.method !== "POST") {
      return new Response("Method not allowed", { status: 405, headers: { ...corsHeaders, Allow: "POST, OPTIONS" } });
    }
    const accept = request.headers.get("Accept") || "";
    if (!accept.includes("application/json") && !accept.includes("text/event-stream")) {
      return new Response("Accept must include application/json or text/event-stream", { status: 406, headers: corsHeaders });
    }
    const contentType = request.headers.get("Content-Type") || "";
    if (!contentType.toLowerCase().includes("application/json")) {
      return new Response("Content-Type must be application/json", { status: 415, headers: corsHeaders });
    }
    let message;
    try {
      message = await request.json();
    } catch {
      return jsonRpcError(null, -32700, "Parse error");
    }
    return handleRpc(message);
  }
};
