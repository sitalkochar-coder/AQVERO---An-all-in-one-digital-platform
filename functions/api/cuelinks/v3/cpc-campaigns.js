/** CPC campaign shortlist for AQVERO.
 * Uses only explicit provider CPC payout values; never substitutes EPC.
 * Currency amounts are never ranked against a different currency.
 */
const H={"content-type":"application/json; charset=utf-8","cache-control":"public, max-age=300","x-content-type-options":"nosniff"};
const json=(v,s=200)=>new Response(JSON.stringify(v),{status:s,headers:H});
const clean=(v,n=120)=>typeof v==="string"?v.replace(/[\u0000-\u001f\u007f]/g,"").slice(0,n):null;
const num=v=>{if(v===null||v===undefined||v==="")return null;const n=Number(v);return Number.isFinite(n)?n:null};
const list=v=>Array.isArray(v)?v.map(x=>clean(typeof x==="string"?x:x?.name,60)).filter(Boolean).slice(0,10):[];
async function getPage(key,params,page){
 const q=new URLSearchParams(params);q.set("page",String(page));
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 try{
  const response=await fetch("https://developers.cuelinks.com/pub_api/v3/campaigns?"+q.toString(),{headers:{Authorization:"Token "+key,Accept:"application/json"},signal:controller.signal});
  let payload;try{payload=await response.json()}catch{return {error:"Cuelinks returned an unreadable campaign response.",status:response.status,page}}
  if(!response.ok)return {error:"Cuelinks rejected campaign page "+page+".",status:response.status,page};
  const rows=Array.isArray(payload?.data)?payload.data:Array.isArray(payload?.campaigns)?payload.campaigns:Array.isArray(payload?.data?.campaigns)?payload.data.campaigns:null;
  if(!rows)return {error:"Cuelinks campaign response did not contain a recognized campaign list.",status:502,page};
  return {rows,meta:payload?.meta||{}};
 }catch(error){return {error:error?.name==="AbortError"?"Cuelinks campaign page timed out.":"Cuelinks campaign request failed.",status:502,page}}
 finally{clearTimeout(timer)}
}
export async function onRequestGet({request,env}){
 const key=typeof env.CUELINKS_FULL_ACCESS_API_KEY==="string"&&env.CUELINKS_FULL_ACCESS_API_KEY.trim()?env.CUELINKS_FULL_ACCESS_API_KEY.trim():typeof env.CUELINKS_API_KEY==="string"?env.CUELINKS_API_KEY.trim():"";
 if(!key)return json({success:false,message:"Cuelinks campaign intelligence is not configured."},503);
 const u=new URL(request.url),country=(u.searchParams.get("country")||"").trim().slice(0,3).toUpperCase(),currency=(u.searchParams.get("currency")||"").trim().toUpperCase(),limit=Number(u.searchParams.get("limit")||"20");
 if(!Number.isInteger(limit)||limit<1||limit>100)return json({success:false,message:"limit must be a whole number from 1 to 100."},400);
 if(currency&&!/^[A-Z]{3}$/.test(currency))return json({success:false,message:"currency must be a three-letter code such as INR or USD."},400);
 const params={access_status:"open",sort:"epc_7d",order:"desc",per_page:"500"};
 if(country)params.country=country;
 const first=await getPage(key,params,1);if(first.error)return json({success:false,stage:"provider-error",providerStatus:first.status,page:first.page,message:first.error},502);
 const declaredPages=num(first.meta?.total_pages),declaredTotal=num(first.meta?.total),paginationKnown=declaredPages!==null||declaredTotal!==null;
 const pages=declaredPages!==null?Math.max(1,Math.ceil(declaredPages)):declaredTotal!==null?Math.max(1,Math.ceil(declaredTotal/500)):first.rows.length>=500?10:1;
 const scanPages=Math.min(pages,10);
 const remaining=await Promise.all(Array.from({length:Math.max(0,scanPages-1)},(_,i)=>getPage(key,params,i+2)));
 const failed=remaining.find(x=>x.error);if(failed)return json({success:false,stage:"provider-error",providerStatus:failed.status,page:failed.page,message:failed.error},502);
 const allRows=[...first.rows,...remaining.flatMap(x=>x.rows)];
 const isCpcType=value=>{const type=String(value||'').toLowerCase().replace(/[^a-z]/g,'');return type==='cpc'||type==='costperclick'||type==='payperclick'||type.includes('perclick')};
 const candidates=allRows.map(r=>({id:num(r.id),name:clean(r.name||r.campaign_name||r.title),domain:clean(r.domain||r.website,180),accessStatus:clean(r.access_status||r.status,40),payoutType:clean(r.payout_type,40),payout:num(r.payout),payoutCurrency:clean(r.payout_currency,12)?.toUpperCase()||null,epc7d:num(r.epc_7d??r.epc7d),epc90d:num(r.epc_90d??r.epc90d),categories:list(r.categories),countries:list(r.countries),deeplinkAllowed:typeof r.deeplink_allowed==="boolean"?r.deeplink_allowed:null})).filter(x=>x.id!==null&&x.name&&isCpcType(x.payoutType)&&x.payout!==null&&x.payout>0);
 const campaigns=candidates.filter(x=>!currency||x.payoutCurrency===currency);
 campaigns.sort((a,b)=>currency?b.payout-a.payout||((b.epc7d??-1)-(a.epc7d??-1)):String(a.payoutCurrency||"UNKNOWN").localeCompare(String(b.payoutCurrency||"UNKNOWN"))||b.payout-a.payout||((b.epc7d??-1)-(a.epc7d??-1)));
 return json({success:true,source:"Cuelinks V3",ranking:currency?"fixed CPC payout descending within "+currency+"; 7-day EPC is only a tie-breaker":"grouped by payout currency; payout descending only within each currency; no cross-currency comparison",filters:{accessStatus:"open",country:country||null,payoutCurrency:currency||null},campaigns:campaigns.slice(0,limit),returnedCpcCampaigns:campaigns.length,allCurrencyCpcCampaigns:candidates.length,scannedCampaigns:allRows.length,scan:{pagesScanned:scanPages,providerTotalPages:declaredPages,providerTotalCampaigns:declaredTotal,truncated:pages>scanPages||(!paginationKnown&&first.rows.length>=500)},note:"Only provider rows explicitly labelled CPC or an explicit per-click equivalent, with a positive payout, are included. Currency amounts are never compared across currencies. Verify publisher-specific eligibility, target-country delivery and current terms before promotion. EPC is historical performance, not a fixed CPC payout. The scan covers up to 10 pages of 500 open campaigns."});
}