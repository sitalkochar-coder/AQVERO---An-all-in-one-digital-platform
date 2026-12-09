/**
 * AQVERO / AQVERO X host-aware edge middleware.
 * The legacy Pages hostname is the isolated AQVERO X experience.
 */
const X_HOST = "aqvero---an-all-in-one-digital-platform.pages.dev";
const LEGACY_HOST = X_HOST;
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

  if (!isX && requestUrl.hostname === LEGACY_HOST && (method === "GET" || method === "HEAD")) {
    const destination = new URL(requestUrl.pathname + requestUrl.search, CANONICAL_ORIGIN);
    return withSecurityHeaders(Response.redirect(destination.toString(), 301));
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
    html = html.replace(/<script\b(?=[^>]*\bsrc=["'][^"']*(?:ads\.js|analytics\.js|pwa\.js|pagead2\.googlesyndication\.com|googletagmanager\.com|google-analytics\.com|doubleclick\.net|adsterra\.com|monetag\.com|nap5k\.com)[^"']*["'])[^>]*>[\s\S]*?<\/script\s*>/gi, "");
    html = html.replace(/<script\b[^>]*>[\s\S]*?(?:adsbygoogle|googletagmanager|google-analytics|ca-pub-3689176550968742|adsterra|monetag|nap5k\.com)[\s\S]*?<\/script\s*>/gi, "");
    html = html.replace(/<iframe\b(?=[^>]*\bsrc=["'][^"']*(?:doubleclick\.net|googletagmanager\.com|googlesyndication\.com|adsterra|monetag)[^"']*["'])[^>]*>[\s\S]*?<\/iframe\s*>/gi, "");
    html = html.replace(/<ins\b[^>]*class=["'][^"']*adsbygoogle[^"']*["'][^>]*>[\s\S]*?<\/ins\s*>/gi, "");
    html = html.replace(/<\/head\s*>/i, xCleanupScript() + "</head>");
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
