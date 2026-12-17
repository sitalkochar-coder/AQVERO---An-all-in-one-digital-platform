/**
 * AQVERO Cuelinks full affiliation report UI.
 * The browser scans all provider pages through the existing read-only endpoint.
 * No credentials or tracking URLs are exposed.
 */
export async function onRequestGet() {
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>AQVERO · Cuelinks affiliation report</title>
<style>
:root{color-scheme:dark;font-family:system-ui,sans-serif;background:#0b1220;color:#eef4ff}body{margin:0;padding:20px;max-width:900px;margin-inline:auto}
h1{font-size:22px;margin:4px 0 8px}p{color:#b9c5d8;line-height:1.5}button{border:0;border-radius:9px;padding:12px 16px;font-weight:700;background:#55d6c2;color:#07131c}button:disabled{opacity:.5}button.secondary{background:#26354d;color:#eef4ff}
.panel{background:#121e31;border:1px solid #31415d;border-radius:12px;padding:14px;margin:14px 0}#status{font-weight:650}progress{width:100%;height:14px}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.stat{background:#1a2940;border-radius:9px;padding:10px}.stat b{display:block;font-size:22px}small{color:#aab8ce}.tablewrap{overflow:auto;max-height:55vh}table{border-collapse:collapse;width:100%;font-size:13px}th,td{text-align:left;padding:8px;border-bottom:1px solid #31415d}input{width:100%;box-sizing:border-box;padding:10px;border-radius:8px;border:1px solid #40516e;background:#0b1220;color:white;margin:8px 0}
</style></head><body>
<h1>Cuelinks · Full affiliation report</h1>
<p>Scans every campaign page using your AQVERO server endpoint. Keep this tab open until the scan finishes. This is read-only; it does not apply to campaigns or create affiliate links.</p>
<div class="panel"><label for="token">Admin diagnostic token</label><input id="token" type="password" autocomplete="off" spellcheck="false" placeholder="Enter AQVERO diagnostic token"><small>Used only in this tab and sent over HTTPS. It is not saved.</small><br><br><button id="start">Scan all campaigns</button> <button id="csv" class="secondary" disabled>Download CSV</button>
<p id="status">Ready. Start the scan when convenient.</p><progress id="progress" value="0" max="1"></progress><small id="detail">No pages scanned yet.</small></div>
<div class="panel grid">
<div class="stat"><b id="total">—</b><small>Total campaigns</small></div><div class="stat"><b id="done">0</b><small>Pages completed</small></div>
<div class="stat"><b id="approved">0</b><small>Explicitly approved</small></div><div class="stat"><b id="open">0</b><small>Open / available to apply</small></div>
<div class="stat"><b id="pending">0</b><small>Not applied / pending</small></div><div class="stat"><b id="other">0</b><small>Other statuses</small></div></div>
<div class="panel"><input id="filter" placeholder="Filter brand, domain or status…" disabled><div class="tablewrap"><table><thead><tr><th>Brand</th><th>Domain</th><th>Access status</th></tr></thead><tbody id="rows"><tr><td colspan="3">No results yet.</td></tr></tbody></table></div><p id="errors"></p></div>
<script src="/cuelinks-affiliations-report.js" defer></script></body></html>`;
  return new Response(html, { headers: {
    "content-type": "text/html; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff"
  }});
}
