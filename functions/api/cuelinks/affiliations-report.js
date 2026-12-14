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
<div class="panel"><button id="start">Scan all campaigns</button> <button id="csv" class="secondary" disabled>Download CSV</button>
<p id="status">Ready. Start the scan when convenient.</p><progress id="progress" value="0" max="1"></progress><small id="detail">No pages scanned yet.</small></div>
<div class="panel grid">
<div class="stat"><b id="total">—</b><small>Total campaigns</small></div><div class="stat"><b id="done">0</b><small>Pages completed</small></div>
<div class="stat"><b id="approved">0</b><small>Explicitly approved</small></div><div class="stat"><b id="open">0</b><small>Open / available to apply</small></div>
<div class="stat"><b id="pending">0</b><small>Not applied / pending</small></div><div class="stat"><b id="other">0</b><small>Other statuses</small></div></div>
<div class="panel"><input id="filter" placeholder="Filter brand, domain or status…" disabled><div class="tablewrap"><table><thead><tr><th>Brand</th><th>Domain</th><th>Access status</th></tr></thead><tbody id="rows"><tr><td colspan="3">No results yet.</td></tr></tbody></table></div><p id="errors"></p></div>
<script>
(() => {
 const $=id=>document.getElementById(id), endpoint='/api/cuelinks/affiliations';
 let records=[],failed=[],finished=false;
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 async function getPage(page){
  let last;
  for(let attempt=0;attempt<3;attempt++){
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
   try{
    const response=await fetch(endpoint+'?page='+page,{cache:'no-store',signal:controller.signal});
    const raw=await response.text();let data;
    try{data=JSON.parse(raw);}catch{throw new Error('API returned a non-JSON response (HTTP '+response.status+').');}
    if(!response.ok||!data.success)throw new Error(data.message||('HTTP '+response.status));
    if(Number(data.page)!==page)throw new Error('Provider returned unexpected page '+data.page);
    return data;
   }catch(e){last=e?.name==='AbortError'?new Error('Request timed out after 20 seconds.'):e;if(attempt<2)await sleep(700*(attempt+1));}
   finally{clearTimeout(timer);}
  }throw last||new Error('Page failed');
 }
 function classify(){const c={approved:0,open:0,pending:0,other:0};
  for(const r of records){const s=String(r.accessStatus||'').toLowerCase();
   if(s==='approved')c.approved++;else if(s==='open')c.open++;
   else if(['not_applied','pending','applied','under_review','requested'].includes(s))c.pending++;else c.other++;}
  $('approved').textContent=c.approved;$('open').textContent=c.open;$('pending').textContent=c.pending;$('other').textContent=c.other;
 }
 function render(){const q=$('filter').value.trim().toLowerCase(),shown=records.filter(r=>(r.brand+' '+(r.domain||'')+' '+r.accessStatus).toLowerCase().includes(q));
  $('rows').replaceChildren();for(const r of shown.slice(0,1500)){const tr=document.createElement('tr');
   for(const v of [r.brand,r.domain||'',r.accessStatus]){const td=document.createElement('td');td.textContent=v;tr.appendChild(td);} $('rows').appendChild(tr);}
  if(!shown.length){const tr=document.createElement('tr'),td=document.createElement('td');td.colSpan=3;td.textContent='No matching campaigns.';tr.appendChild(td);$('rows').appendChild(tr);}
 }
 $('filter').addEventListener('input',render);
 $('csv').addEventListener('click',()=>{const esc=v=>'"'+String(v??'').replace(/"/g,'""')+'"',lines=[['Brand','Domain','Access status','Campaign ID'].map(esc).join(',')];
  for(const r of records)lines.push([r.brand,r.domain,r.accessStatus,r.id].map(esc).join(','));
  const blob=new Blob(['\ufeff'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='aqvero-cuelinks-affiliations.csv';a.click();URL.revokeObjectURL(url);
 });
 $('start').addEventListener('click',async()=>{if(finished)return;$('start').disabled=true;$('status').textContent='Connecting to Cuelinks…';
  try{const first=await getPage(1),totalPages=Number(first.totalPages)||1;$('total').textContent=Number(first.totalCampaigns)||'Unknown';
   $('progress').max=totalPages;$('progress').value=0;const seen=new Set();
   const add=data=>{for(const r of data.campaigns||[]){const key=String(r.id??(r.brand+'|'+r.domain));if(!seen.has(key)){seen.add(key);records.push(r);}}};
   add(first);let completed=1;$('done').textContent=completed;$('progress').value=completed;classify();render();let next=2;
   const worker=async()=>{while(next<=totalPages){const page=next++;try{add(await getPage(page));completed++;}catch(e){failed.push({page,message:String(e.message||e)});}
    $('done').textContent=completed;$('progress').value=completed;$('detail').textContent='Scanned '+completed+' of '+totalPages+' pages · '+records.length+' unique campaigns · '+failed.length+' failed pages';
    classify();render();await sleep(180);}};
   await Promise.all([worker(),worker()]);finished=failed.length===0;
   $('status').textContent=finished?'Scan complete. All pages were retrieved.':'Scan incomplete. Some pages failed; do not treat this as a complete report.';
   $('errors').textContent=failed.length?'Failed pages: '+failed.map(x=>x.page+' ('+x.message+')').join('; '):'No failed pages.';
   $('csv').disabled=records.length===0;$('filter').disabled=false;$('start').textContent=failed.length?'Scan finished with errors':'Scan complete';
  }catch(e){$('status').textContent='Could not start scan: '+String(e.message||e);$('start').disabled=false;}
 });
})();
</script></body></html>`;
  return new Response(html, { headers: {
    "content-type": "text/html; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff"
  }});
}
