/**
 * AQVERO lightweight edge security.
 * Keep normal browsing permissive; reject only obsolete/tunnelling methods and
 * apply consistent browser security headers to every response.
 */
const LEGACY_HOST = "aqvero---an-all-in-one-digital-platform.pages.dev";
const CANONICAL_ORIGIN = "https://aqvero.in";
const DISALLOWED_METHODS = new Set(["TRACE", "TRACK", "CONNECT"]);

// AQVERO X is served by the same Pages project, but only on this exact hostname.
// Keep the legacy Pages hostname separate until the DNS/custom-domain cutover is verified.
export function isAqveroXHost(hostname) {
  return String(hostname || "").toLowerCase() === "x.aqvero.in";
}

function withSecurityHeaders(response) {
  const headers = new Headers(response.headers);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("X-Frame-Options", "SAMEORIGIN");
  headers.set("Strict-Transport-Security", "max-age=15552000");
  headers.set("X-Permitted-Cross-Domain-Policies", "none");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

export async function onRequest(context) {
  const request = context.request;
  const requestUrl = new URL(request.url);
  const method = request.method.toUpperCase();
  const isAqveroX = isAqveroXHost(requestUrl.hostname);

  // These methods are not used by AQVERO and are commonly abused for probing.
  // Do not restrict ordinary GET, HEAD, POST, PUT, PATCH, DELETE or OPTIONS.
  if (DISALLOWED_METHODS.has(method)) {
    return withSecurityHeaders(new Response("Method not allowed", {
      status: 405,
      headers: { "Allow": "GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS" }
    }));
  }

  if (requestUrl.hostname === LEGACY_HOST && !requestUrl.pathname.startsWith("/api/") && (method === "GET" || method === "HEAD")) {
    const destination = new URL(requestUrl.pathname + requestUrl.search, CANONICAL_ORIGIN);
    return withSecurityHeaders(Response.redirect(destination.toString(), 301));
  }

  const response = await context.next();
  // API routes may intentionally serve standalone HTML tools/reports. Do not inject site-wide search or advertising scripts into them.
  if (requestUrl.pathname.startsWith("/api/")) return withSecurityHeaders(response);

  const contentType = response.headers.get("content-type") || "";
  if (method !== "GET" || !contentType.toLowerCase().includes("text/html") || response.status !== 200) {
    return withSecurityHeaders(response);
  }

  let html = await response.text();
  const searchMarkup = '<div data-aqvero-search style="position:relative;display:flex;align-items:center;margin-left:auto;margin-right:8px;flex:0 0 auto;z-index:30"><button type="button" data-aqvero-search-toggle aria-label="Open AQVERO search" aria-expanded="false" style="display:inline-flex;align-items:center;justify-content:center;min-height:40px;padding:9px 14px;border:1px solid #6de0d2;border-radius:10px;background:#17243a;color:#eef4ff;font:700 14px system-ui,sans-serif;cursor:pointer;white-space:nowrap">⌕ Search</button><div data-aqvero-search-panel hidden style="position:absolute;top:calc(100% + 10px);right:0;width:min(88vw,380px);padding:10px;border:1px solid #53617d;border-radius:13px;background:#10182a;box-shadow:0 14px 35px #000b"><input type="search" data-aqvero-search-input placeholder="Search tools, games, calculators…" aria-label="Search AQVERO" autocomplete="off" style="width:100%;padding:12px;border:1px solid #53617d;border-radius:9px;background:#0b1220;color:#fff;font:14px system-ui,sans-serif"><div data-aqvero-search-results style="max-height:55vh;overflow:auto;margin-top:7px"></div></div></div>';
  if (!html.includes("data-aqvero-search-toggle")) {
    html = html.replace(/<\/header\s*>/i, searchMarkup + "</header>");
  }
  const additions = [];
  if (!/\bsrc\s*=\s*["'](?:\/|\.\/)?script\.js(?:[?#][^"']*)?["']/i.test(html)) additions.push('<script src="/script.js?v=search-html-2" defer></script>');
  if (!/\bsrc\s*=\s*["'](?:\/|\.\/)?ads\.js(?:[?#][^"']*)?["']/i.test(html)) additions.push('<script src="/ads.js" defer></script>');
  // Install the original Cuelinks publisher snippet on every successful HTML page.
  // Keep the guard so a page that already includes it is never double-loaded.
  if (!html.includes("cuelinksv2.js") && !html.includes("var cId = '342510'")) {
    additions.push(`<script type='text/javascript'>
      var cId = '342510';

      (function(d, t) {
        var s = document.createElement('script');
        s.type = 'text/javascript';
        s.async = true;
        s.src = (document.location.protocol == 'https:' ? 'https://cdn0.cuelinks.com/js/' : 'http://cdn0.cuelinks.com/js/')  + 'cuelinksv2.js';
        document.getElementsByTagName('body')[0].appendChild(s);
      }());
    </script>`);
  }
  // Expose a deterministic, server-authored profile marker for host-specific UI.
  // This does not load extra ads; campaign eligibility must be verified separately.
  if (isAqveroX) html = html.replace(/<html\b/i, '<html data-aqvero-experience="x"');
  const updated = additions.length
    ? (/<\/body\s*>/i.test(html) ? html.replace(/<\/body\s*>/i, additions.join("") + "</body>") : html + additions.join(""))
    : html;
  const headers = new Headers(response.headers);
  headers.set("x-aqvero-experience", isAqveroX ? "x" : "main");
  headers.delete("content-length");
  headers.delete("content-encoding");
  headers.set("cache-control", "no-store");
  const secured = new Response(updated, { status: response.status, statusText: response.statusText, headers });
  return withSecurityHeaders(secured);
}
