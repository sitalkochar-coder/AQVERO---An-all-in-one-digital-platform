import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";
import {
  calculatePercentage,
  calculateGst,
  calculateDiscount,
  calculateEmi,
  calculateCompoundInterest,
  convertUnits
} from "./calculations.js";

const serverInfo = {
  name: "aqvero-tools",
  version: "0.1.0"
};

export function createMcpServer() {
  const server = new McpServer(serverInfo, {
    instructions: "AQVERO provides free arithmetic and unit-conversion utilities. State assumptions and units clearly. GST is arithmetic only, not tax advice. EMI is an estimate and excludes lender fees."
  });

  server.registerTool(
    "calculate_percentage",
    {
      title: "Calculate percentage",
      description: "Calculate a percentage of a number.",
      inputSchema: { value: z.number(), percentage: z.number() }
    },
    async ({ value, percentage }) => {
      const result = calculatePercentage(value, percentage);
      return { content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result };
    }
  );

  server.registerTool(
    "calculate_gst",
    {
      title: "Calculate GST",
      description: "Calculate GST/VAT added to an amount or extracted from a tax-inclusive amount. This is arithmetic only and does not determine the legally applicable tax rate.",
      inputSchema: {
        amount: z.number().nonnegative(),
        rate: z.number().min(0).max(1000),
        mode: z.enum(["exclusive", "inclusive"]).default("exclusive")
      }
    },
    async ({ amount, rate, mode = "exclusive" }) => {
      const result = calculateGst(amount, rate, mode);
      return { content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result };
    }
  );

  server.registerTool(
    "calculate_discount",
    {
      title: "Calculate discount",
      description: "Calculate savings and final price after a percentage discount.",
      inputSchema: {
        price: z.number().nonnegative(),
        discountPercentage: z.number().min(0).max(100)
      }
    },
    async ({ price, discountPercentage }) => {
      const result = calculateDiscount(price, discountPercentage);
      return { content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result };
    }
  );

  server.registerTool(
    "calculate_emi",
    {
      title: "Calculate loan EMI",
      description: "Estimate monthly EMI, total payment and interest using a reducing-balance monthly interest rate. Excludes fees and lender-specific rounding.",
      inputSchema: {
        principal: z.number().positive(),
        annualRate: z.number().nonnegative(),
        months: z.number().int().min(1).max(1200)
      }
    },
    async ({ principal, annualRate, months }) => {
      const result = calculateEmi(principal, annualRate, months);
      return { content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result };
    }
  );

  server.registerTool(
    "calculate_compound_interest",
    {
      title: "Calculate compound interest",
      description: "Calculate compound growth on a single lump-sum principal. Excludes recurring contributions, taxes and fees.",
      inputSchema: {
        principal: z.number().nonnegative(),
        annualRate: z.number().nonnegative(),
        years: z.number().nonnegative(),
        compoundsPerYear: z.number().int().min(1).max(365).default(1)
      }
    },
    async ({ principal, annualRate, years, compoundsPerYear = 1 }) => {
      const result = calculateCompoundInterest(principal, annualRate, years, compoundsPerYear);
      return { content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result };
    }
  );

  server.registerTool(
    "convert_units",
    {
      title: "Convert units",
      description: "Convert length, mass, volume or time. Supported units: length m, km, cm, mm, mile, ft, in; mass kg, g, mg, tonne, lb, oz; volume l, ml, m3, us_gallon; time second, minute, hour, day.",
      inputSchema: {
        value: z.number(),
        category: z.enum(["length", "mass", "volume", "time"]),
        from: z.string().min(1),
        to: z.string().min(1)
      }
    },
    async ({ value, category, from, to }) => {
      const result = convertUnits(value, category, from, to);
      return { content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result };
    }
  );

  return server;
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, MCP-Protocol-Version, MCP-Session-Id, Last-Event-ID",
  "Access-Control-Expose-Headers": "MCP-Session-Id, MCP-Protocol-Version",
  "Vary": "Origin"
};

function withCors(response) {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(corsHeaders)) headers.set(key, value);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export default {
  async fetch(request) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (url.pathname === "/health" && request.method === "GET") {
      return Response.json({ service: "AQVERO ChatGPT tools", status: "ok", version: serverInfo.version }, { headers: corsHeaders });
    }

    if (url.pathname !== "/mcp") {
      return Response.json({ error: "Not found" }, { status: 404, headers: corsHeaders });
    }

    if (!["GET", "POST", "DELETE"].includes(request.method)) {
      return new Response("Method not allowed", { status: 405, headers: { ...corsHeaders, Allow: "GET, POST, DELETE, OPTIONS" } });
    }

    // Stateless mode: each request gets an isolated server/transport instance.
    // No user session, database, or personal data is persisted.
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    const server = createMcpServer();

    try {
      await server.connect(transport);
      const response = await transport.handleRequest(request);
      if (!response.body) {
        try { await transport.close(); } catch {}
        try { await server.close(); } catch {}
        return withCors(response);
      }
      const body = response.body.pipeThrough(new TransformStream({
        async flush() {
          try { await transport.close(); } catch {}
          try { await server.close(); } catch {}
        },
        async cancel() {
          try { await transport.close(); } catch {}
          try { await server.close(); } catch {}
        }
      }));
      return withCors(new Response(body, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers
      }));
    } catch (error) {
      console.error("AQVERO MCP request failed", error);
      try { await transport.close(); } catch {}
      try { await server.close(); } catch {}
      return Response.json({ error: "AQVERO tool request failed" }, { status: 500, headers: corsHeaders });
    }
  }
};
