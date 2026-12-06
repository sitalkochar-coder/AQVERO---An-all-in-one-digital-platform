/**
 * Keep the legacy Cloudflare Pages hostname from serving a duplicate copy.
 * Add the site-wide search control to the HTML response on every page.
 */
const LEGACY_HOST = "aqvero---an-all-in-one-digital-platform.pages.dev";
const CANONICAL_ORIGIN = "https://aqvero.in";

export async function onRequest(context) {
  const requestUrl = new URL(context.request.url);

  if (requestUrl.hostname === LEGACY_HOST && (context.request.method === "GET" || context.request.method === "HEAD")) {
    const destination = new URL(requestUrl.pathname + requestUrl.search, CANONICAL_ORIGIN);
    return Response.redirect(destination.toString(), 301);
  }

  const response = await context.next();
  const contentType = response.headers.get("content-type") || "";
  if (context.request.method !== "GET" || !contentType.toLowerCase().includes("text/html") || response.status !== 200) return response;

  let html = await response.text();
  const searchMarkup = '<div data-aqvero-search style="position:relative;display:flex;align-items:center;margin-left:auto;margin-right:8px;flex:0 0 auto;z-index:30"><button type="button" data-aqvero-search-toggle aria-label="Open AQVERO search" aria-expanded="false" style="display:inline-flex;align-items:center;justify-content:center;min-height:40px;padding:9px 14px;border:1px solid #6de0d2;border-radius:10px;background:#17243a;color:#eef4ff;font:700 14px system-ui,sans-serif;cursor:pointer;white-space:nowrap">⌕ Search</button><div data-aqvero-search-panel hidden style="position:absolute;top:calc(100% + 10px);right:0;width:min(88vw,380px);padding:10px;border:1px solid #53617d;border-radius:13px;background:#10182a;box-shadow:0 14px 35px #000b"><input type="search" data-aqvero-search-input placeholder="Search tools, games, calculators…" aria-label="Search AQVERO" autocomplete="off" style="width:100%;padding:12px;border:1px solid #53617d;border-radius:9px;background:#0b1220;color:#fff;font:14px system-ui,sans-serif"><div data-aqvero-search-results style="max-height:55vh;overflow:auto;margin-top:7px"></div></div></div>';
  if (!html.includes('data-aqvero-search-toggle')) {
    html = html.replace(/(<header\b[^>]*class=["'][^"']*site-header[^"']*["'][^>]*>)/i, '$1' + searchMarkup);
  }
  const additions = [];
  if (!/\bsrc\s*=\s*["'](?:\/|\.\/)?script\.js(?:[?#][^"']*)?["']/i.test(html)) additions.push('<script src="/script.js?v=search-html-2" defer></script>');
  if (!/\bsrc\s*=\s*["'](?:\/|\.\/)?ads\.js(?:[?#][^"']*)?["']/i.test(html)) additions.push('<script src="/ads.js" defer></script>');
  const updated = additions.length ? (/<\/body\s*>/i.test(html) ? html.replace(/<\/body\s*>/i, additions.join("") + "</body>") : html + additions.join("")) : html;
  const headers = new Headers(response.headers);
  headers.delete("content-length");headers.delete("content-encoding");
  headers.set("cache-control","no-store");
  return new Response(updated,{status:response.status,statusText:response.statusText,headers});
}