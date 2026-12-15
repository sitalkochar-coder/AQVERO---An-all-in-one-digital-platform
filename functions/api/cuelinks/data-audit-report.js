/**
 * AQVERO Cuelinks capability audit. Read-only; scans every page reported by Cuelinks.
 * The separate audit token is held in memory only and sent in an Authorization header.
 */
export async function onRequestGet() {
 const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>AQVERO · Cuelinks audit</title>
 <style>
 :root{color-scheme:dark;font-family:system-ui,sans-serif;background:#0b1220;color:#edf4ff}body{max-width:900px;margin:auto;padding:18px}h1{font-size:22px}.muted{color:#b5c3d8;line-height:1.5}.panel{background:#142239;border:1px solid #30435f;border-radius:12px;padding:14px;margin:14px 0}button{background:#55d6c2;color:#07131c;border:0;border-radius:9px;padding:12px 16px;font-weight:700;margin:4px}button:disabled{opacity:.5}input{box-sizing:border-box;width:100%;padding:12px;border-radius:8px;border:1px solid #526783;background:#091426;color:#fff;margin:8px 0}progress{width:100%;height:14px}.stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.stat{background:#1c2d47;border-radius:8px;padding:10px}.stat b{display:block;font-size:20px}.table{overflow:auto;max-height:60vh}table{width:100%;border-collapse:collapse;font-size:13px}td,th{text-align:left;padding:8px;border-bottom:1px solid #344761}code{overflow-wrap:anywhere}
 </style></head><body><h1>Cuelinks · Full capability audit</h1>
 <p class="muted">Read-only inspection of all offers and all campaigns. Only field names, data types and presence counts are collected. No campaign names, raw records, tracking URLs or credentials are exported. The audit token is held in page memory only.</p>
 <div class="panel"><label for="token">Audit access token</label><input id="token" type="password" autocomplete="off" placeholder="Enter the Cloudflare audit token"><button id="run">Start full audit</button><button id="pause" disabled>Pause</button><p id="status">Ready.</p><progress id="progress" max="1" value="0"></progress><p class="muted" id="detail">Nothing scanned yet.</p></div>
 <div class="panel stats"><div class="stat"><b id="offerCount">—</b><span>Offer records inspected</span></div><div class="stat"><b id="offerPages">—</b><span>Offer pages scanned</span></div><div class="stat"><b id="campaignCount">—</b><span>Campaign records inspected</span></div><div class="stat"><b id="campaignPages">—</b><span>Campaign pages scanned</span></div></div>
 <div class="panel"><h2>Offers: combined fields</h2><p class="muted" id="offerSummary">Awaiting scan.</p><div class="table"><table><thead><tr><th>Field</th><th>Types</th><th>Present in records</th><th>Product clue</th></tr></thead><tbody id="offers"></tbody></table></div></div>
 <div class="panel"><h2>Campaigns: combined fields</h2><p class="muted" id="campaignSummary">Awaiting scan.</p><div class="table"><table><thead><tr><th>Field</th><th>Types</th><th>Present in records</th><th>Product clue</th></tr></thead><tbody id="campaigns"></tbody></table></div></div>
 <script>
 const $=id=>document.getElementById(id);let paused=false,running=false,token="";
 const delay=ms=>new Promise(r=>setTimeout(r,ms));
 async function getPage(type,page){
  let last;
  for(let attempt=0;attempt<4;attempt++){
   try{
    const res=await fetch('/api/cuelinks/data-audit?type='+type+'&page='+page,{cache:'no-store',headers:{Authorization:'Bearer '+token}});
    const data=await res.json();
    if(res.status===502||res.status===503||res.status===429){last=new Error(data.message||'Temporary provider error');await delay(500*Math.pow(2,attempt));continue}
    if(!res.ok||!data.success)throw new Error(data.message||'Request failed (HTTP '+res.status+')');
    return data;
   }catch(e){last=e;if(attempt<3)await delay(500*Math.pow(2,attempt))}
  }
  throw last||new Error('Request failed after retries');
 }
 async function scan(type,base,span){
  let page=1,done=0,totalRecords=0,totalPages=null,expectedTotal=null;const all=new Map();
  while(page!==null){
   while(paused)await delay(250);
   const data=await getPage(type,page);
   if(!Number.isInteger(data.totalPages)||data.totalPages<1||!Number.isFinite(data.total)||data.total<0)throw new Error(type+': pagination metadata missing; stopped safely.');
   if(totalPages===null){totalPages=data.totalPages;expectedTotal=data.total}
   if(data.totalPages!==totalPages||data.total!==expectedTotal)throw new Error(type+': pagination totals changed during scan; stopped safely.');
   if(data.page!==page||data.recordCount<0)throw new Error(type+': unexpected page response; stopped safely.');
   totalRecords+=data.recordCount;done++;
   for(const f of data.fields||[]){let x=all.get(f.path);if(!x){x={path:f.path,types:new Set(),present:0,product:false};all.set(f.path,x)}(f.types||[]).forEach(t=>x.types.add(t));x.present+=f.recordsPresent||0;x.product=x.product||f.possibleProductField}
   $('progress').value=base+span*(done/(totalPages*2));
   $('detail').textContent=type+': '+done+'/'+totalPages+' pages; '+totalRecords+' records inspected.';
   if(data.nextPage===null){if(done!==totalPages||totalRecords!==expectedTotal)throw new Error(type+': scan ended before expected totals. Not marked complete.');page=null}
   else {if(data.nextPage!==page+1||done>=totalPages)throw new Error(type+': invalid next-page sequence. Not marked complete.');page=data.nextPage}
   if(page!==null)await delay(120);
  }
  return {done,totalPages,totalRecords,fields:[...all.values()].sort((a,b)=>a.path.localeCompare(b.path))};
 }
 function render(id,result){$(id).innerHTML=result.fields.map(f=>'<tr><td><code>'+f.path.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))+'</code></td><td>'+[...f.types].join(', ')+'</td><td>'+f.present+'</td><td>'+(f.product?'Possible':'—')+'</td></tr>').join('')||'<tr><td colspan="4">No fields returned.</td></tr>'}
 $('pause').addEventListener('click',()=>{paused=!paused;$('pause').textContent=paused?'Resume':'Pause';$('status').textContent=paused?'Paused.':'Resuming…'});
 $('run').addEventListener('click',async()=>{
  if(running)return;token=$('token').value.trim();if(!token){$('status').textContent='Enter the audit token first.';return}
  running=true;paused=false;$('run').disabled=true;$('pause').disabled=false;$('pause').textContent='Pause';$('status').textContent='Scanning offers…';$('progress').value=0;
  try{
   const offers=await scan('offers',0,.5);$('offerCount').textContent=offers.totalRecords;$('offerPages').textContent=offers.done+'/'+offers.totalPages;$('offerSummary').textContent=offers.fields.length+' distinct fields across all '+offers.done+' pages.';render('offers',offers);
   $('status').textContent='Scanning all campaigns…';
   const campaigns=await scan('campaigns',.5,.5);$('campaignCount').textContent=campaigns.totalRecords;$('campaignPages').textContent=campaigns.done+'/'+campaigns.totalPages;$('campaignSummary').textContent=campaigns.fields.length+' distinct fields across all '+campaigns.done+' pages.';render('campaigns',campaigns);
   $('progress').value=1;$('status').textContent='Full audit complete.';$('detail').textContent='Both datasets matched the provider-reported page and record totals.';
  }catch(e){$('status').textContent='Audit stopped: '+e.message;$('detail').textContent='No complete result is claimed. Correct the issue and start again.'}
  finally{running=false;paused=false;$('run').disabled=false;$('pause').disabled=true;$('pause').textContent='Pause';token='';$('token').value=''}
 });
 </script></body></html>`;
 return new Response(html,{headers:{"content-type":"text/html; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"}});
}
