/**
 * AQVERO Cuelinks data audit report. Read-only browser-side pagination.
 */
export async function onRequestGet() {
 const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>AQVERO · Cuelinks data audit</title>
 <style>
 :root{color-scheme:dark;font-family:system-ui,sans-serif;background:#0b1220;color:#edf4ff}body{max-width:900px;margin:auto;padding:18px}h1{font-size:22px}.muted{color:#b5c3d8;line-height:1.5}.panel{background:#142239;border:1px solid #30435f;border-radius:12px;padding:14px;margin:14px 0}button{background:#55d6c2;color:#07131c;border:0;border-radius:9px;padding:12px 16px;font-weight:700}button:disabled{opacity:.5}progress{width:100%;height:14px}.stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.stat{background:#1c2d47;border-radius:8px;padding:10px}.stat b{display:block;font-size:20px}.table{overflow:auto;max-height:60vh}table{width:100%;border-collapse:collapse;font-size:13px}td,th{text-align:left;padding:8px;border-bottom:1px solid #344761}code{overflow-wrap:anywhere}
 </style></head><body><h1>Cuelinks · Data capability audit</h1>
 <p class="muted">Read-only inspection of offers and campaigns. It checks all offer pages and the first five campaign pages (up to 150 campaigns). Only field names, data types and presence counts are collected. No tracking URLs or record values are displayed. Keep this page open.</p>
 <div class="panel"><button id="run">Start full audit</button><p id="status">Ready.</p><progress id="progress" max="1" value="0"></progress><p class="muted" id="detail">Nothing scanned yet.</p></div>
 <div class="panel stats"><div class="stat"><b id="offerCount">—</b><span>Offer records inspected</span></div><div class="stat"><b id="offerPages">—</b><span>Offer pages scanned</span></div><div class="stat"><b id="campaignCount">—</b><span>Campaign records inspected</span></div><div class="stat"><b id="campaignPages">—</b><span>Campaign pages scanned</span></div></div>
 <div class="panel"><h2>Offers: combined fields</h2><p class="muted" id="offerSummary">Awaiting scan.</p><div class="table"><table><thead><tr><th>Field</th><th>Types</th><th>Present in records</th><th>Product clue</th></tr></thead><tbody id="offers"></tbody></table></div></div>
 <div class="panel"><h2>Campaigns: combined fields</h2><p class="muted" id="campaignSummary">Awaiting scan.</p><div class="table"><table><thead><tr><th>Field</th><th>Types</th><th>Present in records</th><th>Product clue</th></tr></thead><tbody id="campaigns"></tbody></table></div></div>
 <script>
 const $=id=>document.getElementById(id);
 const delay=ms=>new Promise(r=>setTimeout(r,ms));
 async function scan(type,maxPages,progressBase,progressSpan){
  let page=1,totalPages=null,totalRecords=0,done=0;const all=new Map();
  while(page && done<maxPages){
   const res=await fetch('/api/cuelinks/data-audit?type='+type+'&page='+page,{cache:'no-store'});
   const data=await res.json();if(!res.ok||!data.success)throw new Error(type+' page '+page+': '+(data.message||'request failed'));
   totalPages=data.totalPages||totalPages;totalRecords+=data.recordCount||0;done++;
   for(const f of data.fields||[]){let x=all.get(f.path);if(!x){x={path:f.path,types:new Set(),present:0,product:false};all.set(f.path,x)}(f.types||[]).forEach(t=>x.types.add(t));x.present+=f.recordsPresent||0;x.product=x.product||f.possibleProductField}
   $('progress').value=progressBase+progressSpan*(done/Math.min(totalPages||maxPages,maxPages));
   $('detail').textContent=type+': '+done+' page(s), '+totalRecords+' records; '+(totalPages||'?')+' total pages reported.';
   page=data.nextPage;
   if(page && done<maxPages)await delay(120);
  }
  return {done,totalPages,totalRecords,fields:[...all.values()].sort((a,b)=>a.path.localeCompare(b.path))};
 }
 function render(id,result){$(id).innerHTML=result.fields.map(f=>'<tr><td><code>'+f.path.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))+'</code></td><td>'+[...f.types].join(', ')+'</td><td>'+f.present+'</td><td>'+(f.product?'Possible':'—')+'</td></tr>').join('')||'<tr><td colspan="4">No fields returned.</td></tr>'}
 $('run').addEventListener('click',async()=>{ $('run').disabled=true;$('status').textContent='Scanning…';$('progress').value=0;
 try{
  const offers=await scan('offers',100,0,.75);$('offerCount').textContent=offers.totalRecords;$('offerPages').textContent=offers.done+'/'+(offers.totalPages||'?');$('offerSummary').textContent=offers.fields.length+' distinct fields found across scanned pages.';render('offers',offers);
  const campaigns=await scan('campaigns',5,.75,.25);$('campaignCount').textContent=campaigns.totalRecords;$('campaignPages').textContent=campaigns.done+'/'+(campaigns.totalPages||'?');$('campaignSummary').textContent=campaigns.fields.length+' distinct fields found across '+campaigns.done+' campaign pages. Campaign scan is intentionally capped at five pages.';render('campaigns',campaigns);
  $('progress').value=1;$('status').textContent='Audit complete.';$('detail').textContent='Offers: '+offers.done+' pages. Campaigns: '+campaigns.done+' pages.';
 }catch(e){$('status').textContent='Audit stopped: '+e.message;$('detail').textContent='You can retry; already completed pages are read-only and no account changes were made.'}
 finally{$('run').disabled=false}
 });
 </script></body></html>`;
 return new Response(html,{headers:{"content-type":"text/html; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"}});
}
