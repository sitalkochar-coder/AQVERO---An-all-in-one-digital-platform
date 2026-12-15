/**
 * Temporary AQVERO Cuelinks commercial audit dashboard.
 * Token remains in memory only; output contains aggregate statistics, not raw records.
 */
export async function onRequestGet() {
 const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>AQVERO · Cuelinks commercial audit</title>
 <style>
 :root{color-scheme:dark;font-family:system-ui,sans-serif;background:#091321;color:#edf4ff}body{max-width:960px;margin:auto;padding:16px}h1{font-size:22px}h2{font-size:17px;margin:0 0 8px}.muted{color:#aebed3;line-height:1.5}.panel{background:#13243a;border:1px solid #30465f;border-radius:12px;padding:14px;margin:12px 0}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.stat{background:#1b304b;border-radius:9px;padding:11px}.stat b{display:block;font-size:21px}.stat span{font-size:12px;color:#c0cee0}input{box-sizing:border-box;width:100%;padding:12px;border-radius:8px;border:1px solid #526783;background:#081426;color:white;margin:8px 0}button{background:#58d8c4;color:#07151c;border:0;border-radius:9px;padding:12px 16px;font-weight:700;margin:4px}button:disabled{opacity:.5}progress{width:100%;height:14px}.table{overflow:auto;max-height:55vh}table{width:100%;border-collapse:collapse;font-size:13px}td,th{text-align:left;padding:8px;border-bottom:1px solid #344a63}td:last-child,th:last-child{text-align:right;font-variant-numeric:tabular-nums}.pill{display:inline-block;background:#243d59;border-radius:20px;padding:4px 8px;margin:3px;font-size:12px}
 </style></head><body><h1>Cuelinks · Commercial capability audit</h1>
 <p class="muted">Protected, read-only, full pagination scan. This audit counts campaign access, countries, verticals, deeplink and publisher eligibility, payout/EPC ranges, offer status and offer-to-campaign linkage. It does not export campaign names, advertiser domains, raw URLs, tracking links or credentials. Token stays in this page's memory and is cleared after the run.</p>
 <section class="panel"><label for="token">Temporary audit token</label><input id="token" type="password" autocomplete="off" placeholder="Enter the temporary Cloudflare audit token"><button id="run">Run full commercial audit</button><button id="pause" disabled>Pause</button><p id="status">Ready.</p><progress id="progress" max="1" value="0"></progress><p id="detail" class="muted">No records scanned yet.</p></section>
 <section class="panel grid"><div class="stat"><b id="offerRecords">—</b><span>Offers inspected</span></div><div class="stat"><b id="campaignRecords">—</b><span>Campaigns inspected</span></div><div class="stat"><b id="eligible">—</b><span>Access status: approved/eligible (exact provider labels)</span></div><div class="stat"><b id="deeplink">—</b><span>Deeplink-enabled campaigns</span></div><div class="stat"><b id="linked">—</b><span>Offers linked to a campaign in feed</span></div><div class="stat"><b id="countries">—</b><span>Distinct country entries</span></div></section>
 <div id="reports"></div>
 <script>
 const $=id=>document.getElementById(id);let paused=false,running=false,token="";
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 function mergeCounts(dst,src){for(const [k,v] of Object.entries(src||{}))dst[k]=(dst[k]||0)+v}
 function mergeMetrics(dst,src){for(const [k,v] of Object.entries(src||{})){const d=dst[k]||(dst[k]={count:0,numericCount:0,sum:0,min:null,max:null});d.count+=v.count;d.numericCount+=v.numericCount;d.sum+=v.sum;if(v.min!==null)d.min=d.min===null?v.min:Math.min(d.min,v.min);if(v.max!==null)d.max=d.max===null?v.max:Math.max(d.max,v.max)}}
 function makeAgg(){return {counts:{},countries:{},categories:{},payout:{},epc7d:{},epc90d:{},offers:{},offerCampaignCounts:{},campaignIds:new Set(),records:0,pages:0,total:null,totalPages:null}}
 async function getPage(type,page){
  let last;
  for(let i=0;i<4;i++){try{
   const res=await fetch('/api/cuelinks/commercial-audit?type='+type+'&page='+page,{cache:'no-store',headers:{Authorization:'Bearer '+token}});
   const data=await res.json();
   if([429,502,503].includes(res.status)){last=new Error(data.message||'Temporary provider error');await wait(600*Math.pow(2,i));continue}
   if(!res.ok||!data.success)throw new Error(data.message||'Request failed (HTTP '+res.status+')');
   return data;
  }catch(e){last=e;if(i<3)await wait(600*Math.pow(2,i))}}
  throw last||new Error('Request failed after retries');
 }
 async function scan(type,base,span){
  const out=makeAgg();let page=1;
  while(page!==null){
   while(paused)await wait(250);
   const d=await getPage(type,page);
   if(!Number.isInteger(d.totalPages)||d.totalPages<1||!Number.isFinite(d.total))throw new Error(type+': invalid pagination metadata.');
   if(out.total===null){out.total=d.total;out.totalPages=d.totalPages}
   if(out.total!==d.total||out.totalPages!==d.totalPages||d.page!==page)throw new Error(type+': pagination changed or page mismatch; scan stopped.');
   out.records+=d.recordCount;out.pages++;
   const a=d.aggregate||{};
   mergeCounts(out.counts,a.counts);mergeCounts(out.countries,a.countries);mergeCounts(out.categories,a.categories);mergeCounts(out.offers,a.offers);
   mergeMetrics(out.payout,a.payout);mergeMetrics(out.epc7d,a.epc7d);mergeMetrics(out.epc90d,a.epc90d);
   mergeCounts(out.offerCampaignCounts,a.offerCampaignCounts);
   (a.campaignIds||[]).forEach(id=>out.campaignIds.add(String(id)));
   $('progress').value=base+span*(out.pages/out.totalPages);
   $('detail').textContent=type+': '+out.pages+'/'+out.totalPages+' pages · '+out.records.toLocaleString()+' records.';
   if(d.nextPage===null){if(out.pages!==out.totalPages||out.records!==out.total)throw new Error(type+': provider totals do not match scanned totals; not marked complete.');page=null}
   else{if(d.nextPage!==page+1||out.pages>=out.totalPages)throw new Error(type+': invalid page sequence.');page=d.nextPage}
   if(page!==null)await wait(140);
  }
  return out;
 }
 function table(title,obj,metric=false){
  const entries=Object.entries(obj||{}).sort((a,b)=>b[1].count!==undefined?b[1].count-a[1].count:(b[1]-a[1]));
  const rows=entries.map(([k,v])=>{if(metric){const avg=v.numericCount?(v.sum/v.numericCount):null;return '<tr><td>'+esc(k)+'</td><td>'+v.count.toLocaleString()+'</td><td>'+v.numericCount.toLocaleString()+'</td><td>'+(avg===null?'—':avg.toFixed(4))+'</td><td>'+(v.min===null?'—':v.min.toFixed(4))+' – '+(v.max===null?'—':v.max.toFixed(4))+'</td></tr>'}return '<tr><td>'+esc(k)+'</td><td>'+Number(v).toLocaleString()+'</td></tr>'}).join('');
  const head=metric?'<tr><th>Group</th><th>Records</th><th>Numeric</th><th>Average</th><th>Range</th></tr>':'<tr><th>Group</th><th>Count</th></tr>';
  return '<section class="panel"><h2>'+esc(title)+'</h2><div class="table"><table><thead>'+head+'</thead><tbody>'+(rows||'<tr><td colspan="5">No values</td></tr>')+'</tbody></table></div></section>';
 }
 function render(o,c){
  const access=c.counts.access_status||{}, deeplink=c.counts.deeplink_allowed||{};
  const eligible=Object.entries(access).filter(([k])=>["approved","eligible","active"].includes(k.trim().toLowerCase())).reduce((s,[,v])=>s+v,0);
  const deep=deeplink.true||0;
  let linked=0,unlinked=0;for(const [id,n] of Object.entries(o.offerCampaignCounts)){if(c.campaignIds.has(id))linked+=n;else unlinked+=n}
  $('offerRecords').textContent=o.records.toLocaleString();$('campaignRecords').textContent=c.records.toLocaleString();
  $('eligible').textContent=eligible.toLocaleString();$('deeplink').textContent=deep.toLocaleString();
  $('linked').textContent=linked.toLocaleString()+' / '+o.records.toLocaleString();$('countries').textContent=Object.keys(c.countries).length.toLocaleString();
  const linkedPct=o.records?((linked/o.records)*100).toFixed(1)+'%':'—';
  $('reports').innerHTML=
   '<section class="panel"><h2>Coverage and linkage</h2><p class="muted">Offers with a campaign_id found in the complete campaign feed: <b>'+linked.toLocaleString()+'</b> ('+linkedPct+'). Unmatched offer references: '+unlinked.toLocaleString()+'. Offers without a campaign_id: '+(o.offers.campaign_id_missing||0)+'. This measures feed linkage, not advertiser approval or tracking-link validity.</p><p class="muted">Campaigns whose access_status label contains “approved”, “eligible” or “active”: '+eligible.toLocaleString()+'; inspect the exact status breakdown below before treating these as usable.</p></section>'+
   table('Campaign access status',access)+table('Campaign types',c.counts.campaign_type)+table('Countries covered (campaign-country associations)',c.countries)+table('Categories / verticals (campaign-category associations)',c.categories)+table('Deeplink permission',deeplink)+table('Publisher eligibility flags',Object.fromEntries(Object.entries(c.counts).filter(([k])=>/publishers_allowed|sub_ids_allowed|missing_transactions_accepted|is_featured/.test(k))))+
   table('Payout by currency and payout type',c.payout,true)+table('EPC · 7-day by currency',c.epc7d,true)+table('EPC · 90-day by currency',c.epc90d,true)+table('Offer status, type, coupon and date windows',o.offers);
 }
 $('pause').addEventListener('click',()=>{paused=!paused;$('pause').textContent=paused?'Resume':'Pause';$('status').textContent=paused?'Paused.':'Resuming…'});
 $('run').addEventListener('click',async()=>{
  if(running)return;token=$('token').value.trim();if(!token){$('status').textContent='Enter the temporary audit token.';return}
  running=true;paused=false;$('run').disabled=true;$('pause').disabled=false;$('status').textContent='Scanning all offers…';$('progress').value=0;$('reports').innerHTML='';
  try{const offers=await scan('offers',0,.12);$('status').textContent='Offers complete. Scanning all campaigns…';const campaigns=await scan('campaigns',.12,.88);$('progress').value=1;render(offers,campaigns);$('status').textContent='Commercial audit complete.';$('detail').textContent='Both datasets matched provider-reported page and record totals.'}
  catch(e){$('status').textContent='Audit stopped: '+e.message;$('detail').textContent='No complete result is claimed. Fix the issue and run again.'}
  finally{running=false;paused=false;token='';$('token').value='';$('run').disabled=false;$('pause').disabled=true;$('pause').textContent='Pause'}
 });
 </script></body></html>`;
 return new Response(html,{headers:{"content-type":"text/html; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"}});
}
