/** CPC campaign shortlist for AQVERO.
 * Ranks open Cuelinks campaigns by provider-supplied fixed CPC payout.
 * EPC is shown as context only and is never substituted for CPC payout.
 */
const H={"content-type":"application/json; charset=utf-8","cache-control":"public, max-age=300","x-content-type-options":"nosniff"};
const json=(v,s=200)=>new Response(JSON.stringify(v),{status:s,headers:H});
const clean=(v,n=120)=>typeof v==="string"?v.replace(/[\u0000-\u001f\u007f]/g,"").slice(0,n):null;
const num=v=>{if(v===null||v===undefined||v==="")return null;const n=Number(v);return Number.isFinite(n)?n:null};
const list=v=>Array.isArray(v)?v.map(x=>clean(typeof x==="string"?x:x?.name,60)).filter(Boolean).slice(0,10):[];
export async function onRequestGet({request,env}){
 const key=typeof env.CUELINKS_FULL_ACCESS_API_KEY==="string"&&env.CUELINKS_FULL_ACCESS_API_KEY.trim()?env.CUELINKS_FULL_ACCESS_API_KEY.trim():typeof env.CUELINKS_API_KEY==="string"?env.CUELINKS_API_KEY.trim():"";
 if(!key)return json({success:false,message:"Cuelinks campaign intelligence is not configured."},503);
 const u=new URL(request.url),country=(u.searchParams.get("country")||"").trim().slice(0,3).toUpperCase();
 const limitRaw=u.searchParams.get("limit")||"20",limit=Number(limitRaw);
 if(!Number.isInteger(limit)||limit<1||limit>100)return json({success:false,message:"limit must be a whole number from 1 to 100."},400);
 const params=new URLSearchParams({access_status:"open",sort:"epc_7d",order:"desc",per_page:"500",page:"1"});
 if(country)params.set("country",country);
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 try{
  const upstream=await fetch("https://developers.cuelinks.com/pub_api/v3/campaigns?"+params.toString(),{headers:{Authorization:"Token "+key,Accept:"application/json"},signal:controller.signal});
  let payload;try{payload=await upstream.json()}catch{return json({success:false,stage:"provider-response",message:"Cuelinks returned an unreadable campaign response."},502)}
  if(!upstream.ok)return json({success:false,stage:"provider-error",providerStatus:upstream.status,message:"Cuelinks rejected the CPC campaign query."},502);
  const rows=Array.isArray(payload?.data)?payload.data:Array.isArray(payload?.campaigns)?payload.campaigns:Array.isArray(payload?.data?.campaigns)?payload.data.campaigns:null;
  if(!rows)return json({success:false,stage:"response-shape",message:"Cuelinks campaign response did not contain a recognized campaign list."},502);
  const campaigns=rows.map(r=>({id:num(r.id),name:clean(r.name||r.campaign_name||r.title),domain:clean(r.domain||r.website,180),accessStatus:clean(r.access_status||r.status,40),payoutType:clean(r.payout_type,40),payout:num(r.payout),payoutCurrency:clean(r.payout_currency,12),epc7d:num(r.epc_7d??r.epc7d),epc90d:num(r.epc_90d??r.epc90d),categories:list(r.categories),countries:list(r.countries),deeplinkAllowed:typeof r.deeplink_allowed==="boolean"?r.deeplink_allowed:null})).filter(x=>x.id!==null&&x.name&&String(x.payoutType||"").trim().toLowerCase()==="cpc"&&x.payout!==null&&x.payout>0);
  campaigns.sort((a,b)=>b.payout-a.payout||(b.epc7d??-1)-(a.epc7d??-1));
  const meta=payload?.meta&&typeof payload.meta==="object"?payload.meta:{};
  return json({success:true,source:"Cuelinks V3",ranking:"fixed CPC payout descending; 7-day EPC used only as tie-breaker",filters:{accessStatus:"open",country:country||null},campaigns:campaigns.slice(0,limit),returnedCpcCampaigns:campaigns.length,scannedCampaigns:rows.length,pagination:{page:num(meta.page)||1,perPage:num(meta.per_page)||rows.length,total:num(meta.total),totalPages:num(meta.total_pages)},note:"Only provider rows explicitly labelled payout_type CPC with a positive payout are included. Payout currency and publisher-specific campaign eligibility must be confirmed before promotion. EPC is historical performance, not a fixed CPC payout. This scan covers only the first returned page of up to 500 open campaigns."});
 }catch(error){return json({success:false,stage:error?.name==="AbortError"?"timeout":"network",message:error?.name==="AbortError"?"Cuelinks CPC campaign query timed out.":"Cuelinks CPC campaign query failed."},502)}
 finally{clearTimeout(timer)}
}