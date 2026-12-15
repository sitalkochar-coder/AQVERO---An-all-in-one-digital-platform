import { requireDiagnosticAuth } from "../_lib/diagnostic-auth.js";
/**
 * AQVERO Cuelinks campaign affiliation report.
 * Read-only. Uses CUELINKS_API_KEY and never returns credentials or tracking URLs.
 * One provider page per request to avoid long-running scans/timeouts.
 */
const HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff"
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: HEADERS });
}

function cleanRecord(record) {
  if (!record || typeof record !== "object" || Array.isArray(record)) return null;
  const name = record.name || record.campaign_name || record.title;
  const domain = record.domain || record.url || record.website;
  const status = record.access_status || record.status || record.application_status;
  if (typeof name !== "string" || !name.trim()) return null;
  return {
    id: ["string", "number"].includes(typeof record.id) ? record.id : null,
    brand: name.trim().slice(0, 160),
    domain: typeof domain === "string" ? domain.slice(0, 200) : null,
    accessStatus: typeof status === "string" ? status.slice(0, 80) : "not_provided"
  };
}

export async function onRequestGet({ request, env }) {
  const authResponse = await requireDiagnosticAuth(request, env);
  if (authResponse) return authResponse;
  const apiKey = env.CUELINKS_API_KEY;
  if (typeof apiKey !== "string" || !apiKey.trim()) {
    return json({ success: false, stage: "configuration", message: "CUELINKS_API_KEY is not available to this Pages Function." }, 503);
  }

  const url = new URL(request.url);
  const rawPage = Number(url.searchParams.get("page") || "1");
  if (!Number.isInteger(rawPage) || rawPage < 1 || rawPage > 10000) {
    return json({ success: false, stage: "input", message: "page must be a positive integer." }, 400);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const endpoint = new URL("https://developers.cuelinks.com/pub_api/v3/campaigns.json");
    endpoint.searchParams.set("page", String(rawPage));
    const upstream = await fetch(endpoint.toString(), {
      method: "GET",
      headers: {
        "Authorization": "Token " + apiKey.trim(),
        "Accept": "application/json"
      },
      signal: controller.signal
    });

    const raw = await upstream.text();
    let payload;
    try { payload = JSON.parse(raw); }
    catch {
      return json({ success: false, stage: "provider-response", providerStatus: upstream.status, message: "Cuelinks returned a non-JSON response." }, 502);
    }

    if (!upstream.ok) {
      const message = typeof payload?.message === "string" ? payload.message.slice(0, 300) :
        typeof payload?.error === "string" ? payload.error.slice(0, 300) : "Cuelinks rejected the campaigns request.";
      return json({ success: false, stage: "provider-error", providerStatus: upstream.status, message }, 502);
    }

    const records = Array.isArray(payload?.data) ? payload.data :
      Array.isArray(payload?.campaigns) ? payload.campaigns :
      Array.isArray(payload?.data?.campaigns) ? payload.data.campaigns : null;
    if (!records) {
      return json({ success: false, stage: "response-shape", providerStatus: upstream.status, message: "Campaign records were not found in the provider response." }, 502);
    }

    const campaigns = records.map(cleanRecord).filter(Boolean);
    const counts = {};
    for (const campaign of campaigns) {
      const key = campaign.accessStatus.toLowerCase();
      counts[key] = (counts[key] || 0) + 1;
    }
    const meta = payload?.meta && typeof payload.meta === "object" ? payload.meta : {};
    return json({
      success: true,
      stage: "affiliation-page",
      providerStatus: upstream.status,
      page: Number(meta.page) || rawPage,
      perPage: Number(meta.per_page) || campaigns.length,
      totalCampaigns: Number(meta.total) || null,
      totalPages: Number(meta.total_pages) || null,
      nextPage: meta.next_page == null ? null : Number(meta.next_page),
      statusCountsOnThisPage: counts,
      campaigns,
      note: "This is one page of campaign access statuses, not a complete account-wide approval list. Continue through nextPage to inspect every campaign. Only statuses explicitly indicating approval should be treated as affiliated."
    });
  } catch (error) {
    return json({
      success: false,
      stage: error?.name === "AbortError" ? "timeout" : "network",
      message: error?.name === "AbortError" ? "Cuelinks campaign request timed out." : "Cuelinks campaign request failed before an HTTP response."
    }, 502);
  } finally {
    clearTimeout(timeout);
  }
}
