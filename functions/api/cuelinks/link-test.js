import { requireDiagnosticAuth } from "../_lib/diagnostic-auth.js";
/**
 * AQVERO Cuelinks API v3 write:links diagnostic.
 * POST /api/cuelinks/link-test with any public HTTPS merchant or product URL.
 * Server-side only; never exposes the API key or full tracking URL.
 * This test creates a link conversion at Cuelinks but does not publish it.
 */
const HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff"
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: HEADERS });
}

function safeHost(value) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return null;
    const host = url.hostname.toLowerCase();
    if (
      host === "clnk.in" || host.endsWith(".clnk.in") ||
      host === "linksredirect.com" || host.endsWith(".linksredirect.com")
    ) return host;
    return null;
  } catch {
    return null;
  }
}

export async function onRequestGet() {
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>AQVERO Cuelinks Test</title>
<style>
:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:20px;background:#0b1220;color:#e8eef8;font:16px system-ui,sans-serif}.panel{width:min(100%,520px);padding:24px;border:1px solid #263751;border-radius:18px;background:#121d30}h1{font-size:22px;margin:0 0 8px}p{color:#aebbd0;line-height:1.5}.url{padding:12px;border-radius:10px;background:#0b1526;overflow-wrap:anywhere;font-size:14px}button{width:100%;padding:14px;margin-top:18px;border:0;border-radius:10px;background:#16b8ad;color:#062321;font-weight:700;font-size:16px}button:disabled{opacity:.55}pre{display:none;white-space:pre-wrap;overflow-wrap:anywhere;background:#08111f;border:1px solid #263751;border-radius:10px;padding:14px;margin-top:16px;font:13px ui-monospace,monospace}.note{font-size:13px}
</style></head><body><main class="panel"><h1>Cuelinks link conversion test</h1><p>Test any public merchant or product URL with Cuelinks. It does not publish a link or show the tracking URL.</p><div class="url"><b>Product URL</b><br>https://www.tatacliq.com/wrogn-mens-beige-slim-fit-solid-sweater/p-mp000000031736654</div><label for="token">Admin diagnostic token</label><input id="token" type="password" autocomplete="off" spellcheck="false" placeholder="Enter AQVERO diagnostic token" style="width:100%;padding:12px;margin-top:8px;border-radius:9px;border:1px solid #40516e;background:#0b1526;color:#fff"><button id="run">Run link test</button><pre id="result" role="status"></pre><p class="note">The request is sent only after you tap the button. Your diagnostic token is used in this tab only and is not saved. No affiliate API key is needed.</p></main>
<script>
const b=document.getElementById('run'),o=document.getElementById('result'),t=document.getElementById('token');
b.addEventListener('click',async()=>{const token=t.value.trim();if(token.length<24){o.style.display='block';o.textContent='Enter the AQVERO diagnostic token first.';return;}b.disabled=true;b.textContent='Testing…';o.style.display='block';o.textContent='Contacting Cuelinks…';try{const r=await fetch('/api/cuelinks/link-test',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},body:JSON.stringify({url:'https://www.tatacliq.com/wrogn-mens-beige-slim-fit-solid-sweater/p-mp000000031736654'})});const d=await r.json();o.textContent=JSON.stringify(d,null,2)}catch(e){o.textContent='Request failed: '+(e.message||'Network error')}finally{b.disabled=false;b.textContent='Run test again'}});
</script></body></html>`;
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
}

export async function onRequestPost({ request, env }) {
  const authResponse = await requireDiagnosticAuth(request, env);
  if (authResponse) return authResponse;
  const apiKey = env.CUELINKS_API_KEY;
  if (typeof apiKey !== "string" || !apiKey.trim()) {
    return json({ success: false, stage: "configuration", message: "CUELINKS_API_KEY is not available to this Pages Function." }, 503);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ success: false, stage: "input", message: "Send valid JSON containing a url field." }, 400);
  }

  let destination;
  try {
    destination = new URL(String(body?.url || ""));
  } catch {
    return json({ success: false, stage: "input", message: "Enter a valid absolute HTTPS merchant or product URL." }, 400);
  }

  const host = destination.hostname.toLowerCase();
  const isIpLiteral = /^\\[?[0-9a-f:.]+\\]?$/i.test(host);
  const blockedSuffixes = [".localhost", ".local", ".internal", ".test", ".invalid", ".example"];
  if (
    destination.protocol !== "https:" ||
    !host ||
    !host.includes(".") ||
    isIpLiteral ||
    host === "localhost" ||
    blockedSuffixes.some(suffix => host.endsWith(suffix)) ||
    destination.username ||
    destination.password ||
    (destination.port && destination.port !== "443")
  ) {
    return json({ success: false, stage: "input", message: "Only public merchant URLs using HTTPS on the standard web port are accepted." }, 400);
  }

  // Preserve the merchant path and query; remove only the fragment.
  destination.hash = "";
  const cleanUrl = destination.toString();

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const upstream = await fetch("https://developers.cuelinks.com/pub_api/v3/links/convert", {
      method: "POST",
      headers: {
        "Authorization": "Token " + apiKey.trim(),
        "Accept": "application/json",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ url: cleanUrl, shorten: true }),
      signal: controller.signal
    });

    const raw = await upstream.text();
    let payload;
    try {
      payload = JSON.parse(raw);
    } catch {
      return json({
        success: false,
        stage: "provider-response",
        providerStatus: upstream.status,
        contentType: upstream.headers.get("content-type") || null,
        message: "Cuelinks returned a non-JSON response.",
        responsePreview: raw.slice(0, 300)
      }, 502);
    }

    if (!upstream.ok) {
      const message = typeof payload?.message === "string" ? payload.message.slice(0, 300) :
        typeof payload?.error === "string" ? payload.error.slice(0, 300) :
        "Cuelinks rejected the link conversion request.";
      return json({
        success: false,
        stage: upstream.status === 401 ? "authentication" :
          upstream.status === 403 ? "permission" :
          upstream.status === 422 ? "input-validation" : "provider-error",
        providerStatus: upstream.status,
        message
      }, 502);
    }

    const result = payload?.data && typeof payload.data === "object" ? payload.data : payload;
    const trackingUrl = result?.tracking_url || result?.short_url || result?.url;
    const trackingHost = safeHost(trackingUrl);

    return json({
      success: true,
      stage: "link-conversion-response",
      providerStatus: upstream.status,
      affiliated: result?.affiliated === true,
      trackingUrlReturned: Boolean(trackingHost),
      trackingHost,
      campaignName: typeof result?.campaign?.name === "string" ? result.campaign.name.slice(0, 120) :
        typeof result?.merchant_name === "string" ? result.merchant_name.slice(0, 120) : null,
      message: result?.affiliated === true && trackingHost
        ? "Cuelinks confirmed an affiliated link and returned an approved tracking host. The link was not published."
        : "Cuelinks responded, but did not confirm a monetizable affiliated link."
    });
  } catch (error) {
    return json({
      success: false,
      stage: error?.name === "AbortError" ? "timeout" : "network",
      message: error?.name === "AbortError"
        ? "Cuelinks link conversion request timed out."
        : "Cuelinks link conversion request failed before receiving an HTTP response."
    }, 502);
  } finally {
    clearTimeout(timeout);
  }
}
