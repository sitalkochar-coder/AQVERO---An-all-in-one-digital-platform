(() => {
 'use strict';
 const $=id=>document.getElementById(id), endpoint='/api/cuelinks/affiliations';
 const start=$('start'),status=$('status');
 if(!start||!status)return;
 let records=[],failed=[],finished=false;
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 async function getPage(page,token){
  let last;
  for(let attempt=0;attempt<3;attempt++){
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
   try{
    const response=await fetch(endpoint+'?page='+page,{cache:'no-store',signal:controller.signal,headers:{'Authorization':'Bearer '+token}});
    const raw=await response.text();let data;
    try{data=JSON.parse(raw);}catch{throw new Error('API returned non-JSON (HTTP '+response.status+').');}
    if(!response.ok||!data.success)throw new Error(data.message||('HTTP '+response.status));
    if(Number(data.page)!==page)throw new Error('Unexpected page '+data.page);
    return data;
   }catch(e){last=e?.name==='AbortError'?new Error('Request timed out after 20 seconds.'):e;if(attempt<2)await sleep(700*(attempt+1));}
   finally{clearTimeout(timer);}
  }
  throw last||new Error('Page failed');
 }
 function classify(){const c={approved:0,open:0,pending:0,other:0};
  for(const r of records){const s=String(r.accessStatus||'').toLowerCase();
   if(s==='approved')c.approved++;else if(s==='open')c.open++;
   else if(['not_applied','pending','applied','under_review','requested'].includes(s))c.pending++;else c.other++;}
  $('approved').textContent=c.approved;$('open').textContent=c.open;$('pending').textContent=c.pending;$('other').textContent=c.other;
 }
 function render(){const q=$('filter').value.trim().toLowerCase(),shown=records.filter(r=>(r.brand+' '+(r.domain||'')+' '+r.accessStatus).toLowerCase().includes(q));
  $('rows').replaceChildren();
  for(const r of shown.slice(0,1500)){const tr=document.createElement('tr');
   for(const v of [r.brand,r.domain||'',r.accessStatus]){const td=document.createElement('td');td.textContent=v;tr.appendChild(td);}
   $('rows').appendChild(tr);
  }
  if(!shown.length){const tr=document.createElement('tr'),td=document.createElement('td');td.colSpan=3;td.textContent='No matching campaigns.';tr.appendChild(td);$('rows').appendChild(tr);}
 }
 $('filter').addEventListener('input',render);
 $('csv').addEventListener('click',()=>{const esc=v=>'"'+String(v??'').replace(/"/g,'""')+'"',lines=[['Brand','Domain','Access status','Campaign ID'].map(esc).join(',')];
  for(const r of records)lines.push([r.brand,r.domain,r.accessStatus,r.id].map(esc).join(','));
  const blob=new Blob(['\ufeff'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='aqvero-cuelinks-affiliations.csv';a.click();URL.revokeObjectURL(url);
 });
 start.addEventListener('click',async()=>{
  if(start.disabled||finished)return;
  const token=$('token').value.trim();
  if(token.length<24){status.textContent='Enter the AQVERO diagnostic token to continue.';return;}
  start.disabled=true;records=[];failed=[];$('rows').replaceChildren();$('errors').textContent='';$('done').textContent='0';$('progress').value=0;status.textContent='Connecting securely to AQVERO…';
  try{
   const first=await getPage(1,token),totalPages=Number(first.totalPages)||1;
   $('total').textContent=Number(first.totalCampaigns)||'Unknown';
   $('progress').max=totalPages;$('progress').value=0;
   const seen=new Set(),add=data=>{for(const r of data.campaigns||[]){const key=String(r.id??(r.brand+'|'+r.domain));if(!seen.has(key)){seen.add(key);records.push(r);}}};
   add(first);let completed=1;$('done').textContent=completed;$('progress').value=completed;classify();render();
   let next=2;
   const worker=async()=>{while(next<=totalPages){const page=next++;try{add(await getPage(page,token));completed++;}catch(e){failed.push({page,message:String(e.message||e)});}
    $('done').textContent=completed;$('progress').value=completed;
    $('detail').textContent='Scanned '+completed+' of '+totalPages+' pages · '+records.length+' unique campaigns · '+failed.length+' failed pages';
    classify();render();await sleep(180);
   }};
   await Promise.all([worker(),worker()]);
   finished=failed.length===0;
   status.textContent=finished?'Scan complete. All pages were retrieved.':'Scan incomplete. Some pages failed; do not treat this as complete.';
   $('errors').textContent=failed.length?'Failed pages: '+failed.map(x=>x.page+' ('+x.message+')').join('; '):'No failed pages.';
   $('csv').disabled=records.length===0;$('filter').disabled=false;
   start.textContent=failed.length?'Retry failed scan':'Scan complete';
   if(!failed.length)$('token').value='';
   else start.disabled=false;
  }catch(e){status.textContent='Could not start scan: '+String(e.message||e);start.disabled=false;}
 });
 start.disabled=false;
 status.textContent='Ready. Scan controls loaded.';
})();
