/**
 * AQVERO / AQVERO X host-aware edge middleware.
 * The legacy Pages hostname is the isolated AQVERO X experience.
 */
const X_HOST = "aqvero-x.pages.dev";
const CANONICAL_ORIGIN = "https://aqvero.in";
const X_ORIGIN = "https://" + X_HOST;
const DISALLOWED_METHODS = new Set(["TRACE", "TRACK", "CONNECT"]);

function withSecurityHeaders(response) {
  const headers = new Headers(response.headers);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("X-Frame-Options", "SAMEORIGIN");
  headers.set("Strict-Transport-Security", "max-age=15552000");
  headers.set("X-Permitted-Cross-Domain-Policies", "none");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

function xCleanupScript() {
  return '<script>(function(){try{if("serviceWorker" in navigator){navigator.serviceWorker.getRegistrations().then(function(rs){rs.forEach(function(r){r.unregister();});}).catch(function(){});}if("caches" in window){caches.keys().then(function(ks){ks.filter(function(k){return /^aqvero-shell-/i.test(k);}).forEach(function(k){caches.delete(k);});}).catch(function(){});}}catch(e){}})();</script>';
}

export async function onRequest(context) {
  const request = context.request;
  const requestUrl = new URL(request.url);
  const method = request.method.toUpperCase();
  const isX = requestUrl.hostname === X_HOST;

  if (DISALLOWED_METHODS.has(method)) {
    return withSecurityHeaders(new Response("Method not allowed", {
      status: 405, headers: { "Allow": "GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS" }
    }));
  }

  if (isX && ["/sw.js", "/manifest.webmanifest", "/pwa.js", "/ads.js", "/analytics.js", "/ads.txt"].includes(requestUrl.pathname)) {
    return withSecurityHeaders(new Response("Not found", { status: 404 }));
  }

  const response = await context.next();
  const contentType = response.headers.get("content-type") || "";

  if (isX && method === "GET" && contentType.toLowerCase().includes("text/html") && response.status === 200) {
    let html = await response.text();
    html = html.replace(/https:\/\/aqvero\.in/gi, X_ORIGIN);
    html = html.replace(/\bAQVERO\b(?!\s+X)/g, "AQVERO X");
    html = html.replace(/<link\b[^>]*rel=["'][^"']*manifest[^"']*["'][^>]*>/gi, "");
    html = html.replace(/<link\b[^>]*rel=["']apple-touch-icon["'][^>]*>/gi, "");
    // Strip inherited advertising and analytics tags from every X page.
    html = html.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, function (tag) {
      return /(?:ads\.js|analytics\.js|pwa\.js|pagead2\.googlesyndication\.com|googletagmanager\.com|google-analytics\.com|doubleclick\.net|adsterra\.com|monetag\.com|nap5k\.com|adsbygoogle|ca-pub-3689176550968742)/i.test(tag) ? "" : tag;
    });
    html = html.replace(/<iframe\b(?=[^>]*\bsrc=["'][^"']*(?:doubleclick\.net|googletagmanager\.com|googlesyndication\.com|adsterra|monetag)[^"']*["'])[^>]*>[\s\S]*?<\/iframe\s*>/gi, "");
    html = html.replace(/<ins\b[^>]*class=["'][^"']*adsbygoogle[^"']*["'][^>]*>[\s\S]*?<\/ins\s*>/gi, "");
    html = html.replace(/<\/head\s*>/i, xCleanupScript() + "</head>");
    // AQVERO X-only inventory: all 10 supplied ad entries, isolated to this hostname.
    // Each placement is labeled and kept in its own responsive, overflow-safe slot.
    const xSponsoredBlock = `
<section aria-label="Sponsored" style="max-width:100%;margin:28px auto 16px;padding:12px 14px;text-align:center;border:1px solid rgba(148,163,184,.28);border-radius:12px;background:rgba(15,23,42,.55)">
  <div style="font:600 10px/1.4 system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#94a3b8;margin-bottom:12px">Sponsored</div>
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:14px;align-items:center;justify-items:center">
    <div style="width:100%;overflow-x:auto"><a href="https://araplhn.org/4/bd2335b72fc0281fea087c25a950900e" target="_blank" rel="nofollow sponsored noopener noreferrer" style="font:600 13px/1.5 system-ui,sans-serif;color:#9bded7;text-decoration:underline">Visit sponsor</a></div>
    <div style="width:100%;max-width:100%;overflow-x:auto"><div id="container-5a796ba671a925b5a2aa15208222c562" style="margin:0 auto;max-width:100%"></div></div>
    <div style="width:100%;max-width:100%;overflow-x:auto;min-height:1px" id="aqx-ad-abscloud"></div>
    <div style="width:100%;max-width:100%;overflow-x:auto"><div id="aqx-ad-4d0f2169cf741c3c19587ece259443ab"></div></div>
    <div style="width:100%;max-width:100%;overflow-x:auto"><div id="aqx-ad-83cf751156556629ac045e92270cc2bd"></div></div>
    <div style="width:100%;max-width:100%;overflow-x:auto"><div id="aqx-ad-5a1e77df2137e5df0192cb07c5660af5"></div></div>
    <div style="width:100%;max-width:100%;overflow-x:auto"><div id="aqx-ad-20d18bb750b788f28e22c1ca33100714"></div></div>
    <div style="width:100%;max-width:100%;overflow-x:auto"><div id="aqx-ad-984b53bb124377956510cf3fc1fee300"></div></div>
    <div style="width:100%;max-width:100%;overflow-x:auto"><div id="aqx-ad-be1652534cb4643ca4812d801865fa00"></div></div>
    <div style="width:100%;max-width:100%;overflow-x:auto"><div id="aqx-ad-f90b970c6ddc84c82ee423ff920bd5a7"></div></div>
  </div>
</section>
<script async fetchpriority="high" data-cfasync="false" src="https://bauval.org/21/5a796ba671a925b5a2aa15208222c562"></script>
<script data-cfasync="false" src="https://abscloud.org/1/df16610e63ffd9986413869da7af98ee"></script>
<script>atOptions = {'key':'4d0f2169cf741c3c19587ece259443ab','format':'iframe','height':250,'width':300,'params':{}};</script>
<script data-cfasync="false" src="https://bauval.org/22/4d0f2169cf741c3c19587ece259443ab"></script>
<script>atOptions = {'key':'83cf751156556629ac045e92270cc2bd','format':'iframe','height':300,'width':160,'params':{}};</script>
<script data-cfasync="false" src="https://bauval.org/22/83cf751156556629ac045e92270cc2bd"></script>
<script>atOptions = {'key':'5a1e77df2137e5df0192cb07c5660af5','format':'iframe','height':600,'width':160,'params':{}};</script>
<script data-cfasync="false" src="https://bauval.org/22/5a1e77df2137e5df0192cb07c5660af5"></script>
<script>atOptions = {'key':'20d18bb750b788f28e22c1ca33100714','format':'iframe','height':90,'width':728,'params':{}};</script>
<script data-cfasync="false" src="https://bauval.org/22/20d18bb750b788f28e22c1ca33100714"></script>
<script data-cfasync="false" src="https://bauval.org/14/984b53bb124377956510cf3fc1fee300"></script>
<script>atOptions = {'key':'be1652534cb4643ca4812d801865fa00','format':'iframe','height':50,'width':320,'params':{}};</script>
<script data-cfasync="false" src="https://bauval.org/22/be1652534cb4643ca4812d801865fa00"></script>
<script>atOptions = {'key':'f90b970c6ddc84c82ee423ff920bd5a7','format':'iframe','height':60,'width':468,'params':{}};</script>
<script data-cfasync="false" src="https://bauval.org/22/f90b970c6ddc84c82ee423ff920bd5a7"></script>`;
    if (!html.includes('aqx-ad-f90b970c6ddc84c82ee423ff920bd5a7')) {
      html = /<\/body\s*>/i.test(html)
        ? html.replace(/<\/body\s*>/i, xSponsoredBlock + "</body>")
        : html + xSponsoredBlock;
    }
    // One-way, clearly labeled referral from AQVERO X to the separate main platform.
    const mainPlatformInvite = '<section aria-label="Why explore AQVERO main platform" style="max-width:820px;margin:20px auto 26px;padding:18px 18px;text-align:left;border:1px solid rgba(148,163,184,.28);border-radius:14px;background:rgba(15,23,42,.42)"><div style="font:700 11px/1.4 system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#9bded7;margin-bottom:7px">Discover more with AQVERO.in</div><h2 style="font:700 19px/1.3 system-ui,sans-serif;color:#f1f5f9;margin:0 0 7px">One platform. More ways to get things done.</h2><p style="font:13px/1.6 system-ui,sans-serif;color:#cbd5e1;margin:0 0 13px">AQVERO.in is the main all-in-one destination, built for more than one kind of task. Explore a broader collection of everyday utilities in one place.</p><ul style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:8px 18px;padding-left:19px;margin:0 0 15px;color:#cbd5e1;font:12px/1.6 system-ui,sans-serif"><li><strong style="color:#f8fafc">Free tools and utilities</strong><br>Explore useful tools without a subscription.</li><li><strong style="color:#f8fafc">Fewer ad interruptions</strong><br>Advertising is limited rather than appearing at every interaction.</li><li><strong style="color:#f8fafc">Mainstream ad experience</strong><br>No adult-oriented ad placements are intended on AQVERO.in.</li><li><strong style="color:#f8fafc">Popunders are limited</strong><br>They are delayed and frequency-capped, not completely disabled.</li><li><strong style="color:#f8fafc">No forced direct-link jumps</strong><br>Sponsored links require a deliberate user click; no automatic redirect is intended.</li><li><strong style="color:#f8fafc">Study, games and more</strong><br>Explore calculators, study utilities, games, business and shopping features.</li></ul><div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px"><a href="https://aqvero.in/?utm_source=aqvero_x&utm_medium=referral&utm_campaign=main_platform_discovery" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:10px 15px;border-radius:9px;background:#9bded7;color:#102a2a;font:700 13px/1.3 system-ui,sans-serif;text-decoration:none">Explore AQVERO.in</a><span style="font:11px/1.5 system-ui,sans-serif;color:#94a3b8">Optional · Your AQVERO X experience stays separate.</span></div></section>';
    if (!html.includes('main_platform_discovery')) {
      html = /<\/body\s*>/i.test(html)
        ? html.replace(/<\/body\s*>/i, mainPlatformInvite + "</body>")
        : html + mainPlatformInvite;
    }
    const additions = [];
    if (!/\bsrc\s*=\s*["'](?:\/|\.\/)?script\.js(?:[?#][^"']*)?["']/i.test(html)) additions.push('<script src="/script.js?v=search-html-2" defer></script>');
    const updated = additions.length
      ? (/<\/body\s*>/i.test(html) ? html.replace(/<\/body\s*>/i, additions.join("") + "</body>") : html + additions.join(""))
      : html;
    const headers = new Headers(response.headers);
    headers.delete("content-length");
    headers.delete("content-encoding");
    headers.set("cache-control", "no-store");
    return withSecurityHeaders(new Response(updated, { status: response.status, statusText: response.statusText, headers }));
  }

  if (isX && (requestUrl.pathname === "/robots.txt" || requestUrl.pathname === "/sitemap.xml")) {
    const body = await response.text();
    const updated = body.replace(/https:\/\/aqvero\.in/gi, X_ORIGIN).replace(/AQVERO/g, "AQVERO X");
    const headers = new Headers(response.headers);
    headers.delete("content-length");
    headers.delete("content-encoding");
    headers.set("cache-control", "no-store");
    return withSecurityHeaders(new Response(updated, { status: response.status, statusText: response.statusText, headers }));
  }

  return withSecurityHeaders(response);
}
