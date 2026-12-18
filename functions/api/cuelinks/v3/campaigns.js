/** AQVERO Cuelinks V3 campaign intelligence endpoint.
 * Read-only, server-side key use. Supports documented filters and EPC sorting.
 * Returns a deliberately limited, normalized campaign view.
 */
const HEADERS={"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"};
const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:HEADERS});
const clean=(v,n=180)=>typeof v==="string"?v.replace(/[\u0000-\u001f\u007f]/g,"").slice(0,n):null;
const num=v=>{if(v===null||v===undefined||v==="")return null;const n=Number(v);return Number.isFinite(n)?n:null};
const domainOnly=v=>{if(typeof v!=="string"||!v.trim())return null;try{const raw=v.trim();const u=new URL(raw.includes("://")?raw:"https://"+raw);return ["http:","https:"].includes(u.protocol)?u.hostname.toLowerCase().slice(0,180):null}catch{return null}};
const list=(v,max=12)=>{const a=Array.isArray(v)?v:(typeof v==="string"?v.split(/[,|]/):[]);return a.map(x=>typeof x==="string"?clean(x,80):clean(x?.name||x?.title||x?.code,80)).filter(Boolean).slice(0,max)};
export async function onRequestGet({request,env}){
 const key=typeof env.CUELINKS_FULL_ACCESS_API_KEY==="string"&&env.CUELINKS_FULL_ACCESS_API_KEY.trim()?env.CUELINKS_FULL_ACCESS_API_KEY.trim():typeof env.CUELINKS_API_KEY==="string"?env.CUELINKS_API_KEY.trim():"";
 if(!key)return reply({success:false,message:"Cuelinks API is not configured."},503);
 const incoming=new URL(request.url),params=new URLSearchParams();
 const allowed=["q","category","country","access_status","sort","order","page","per_page"];
 for(const name of allowed){const value=incoming.searchParams.get(name);if(value!==null&&value.trim())params.set(name,value.trim().slice(0,100))}
 const page=Number(params.get("page")||"1"),perPage=Number(params.get("per_page")||"20");
 if(!Number.isInteger(page)||page<1||page>10000||!Number.isInteger(perPage)||perPage<1||perPage>500)return reply({success:false,message:"Invalid campaign pagination."},400);
 if(params.has("sort")&&!["epc_7d","epc_90d"].includes(params.get("sort")))return reply({success:false,message:"Supported EPC sort values are epc_7d and epc_90d."},400);
 if(params.has("order")&&!["asc","desc"].includes(params.get("order")))return reply({success:false,message:"order must be asc or desc."},400);
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 try{
  const endpoint="https://developers.cuelinks.com/pub_api/v3/campaigns?"+params.toString();
  const upstream=await fetch(endpoint,{headers:{Authorization:"Token "+key,Accept:"application/json"},signal:controller.signal});
  let payload;try{payload=await upstream.json()}catch{return reply({success:false,providerStatus:upstream.status,message:"Cuelinks returned an unreadable campaigns response."},502)}
  if(!upstream.ok)return reply({success:false,providerStatus:upstream.status,message:typeof payload?.message==="string"?payload.message.slice(0,240):"Campaign search was rejected by Cuelinks."},502);
  const records=Array.isArray(payload?.data)?payload.data:Array.isArray(payload?.campaigns)?payload.campaigns:Array.isArray(payload?.data?.campaigns)?payload.data.campaigns:null;
  if(!records)return reply({success:false,stage:"response-shape",message:"Campaign records were not found. The provider response schema needs review.",providerFields:Object.keys(payload||{}).slice(0,30)},502);
  const campaigns=records.slice(0,500).map(r=>({
   id:num(r.id),name:clean(r.name||r.campaign_name||r.title),domain:domainOnly(r.domain||r.website),
   category:clean(r.category||r.category_name,100),categories:list(r.categories),country:clean(r.country||r.country_code,40),countries:list(r.countries),
   accessStatus:clean(r.access_status||r.status||r.application_status,60),
   payoutType:clean(r.payout_type,60),payout:num(r.payout),payoutCurrency:clean(r.payout_currency,12),
   campaignType:clean(r.campaign_type,60),deeplinkAllowed:typeof r.deeplink_allowed==="boolean"?r.deeplink_allowed:null,
   subIdsAllowed:typeof r.sub_ids_allowed==="boolean"?r.sub_ids_allowed:null,
   missingTransactionsAccepted:typeof r.missing_transactions_accepted==="boolean"?r.missing_transactions_accepted:null,
   cookieDuration:clean(r.cookie_duration,60),isFeatured:typeof r.is_featured==="boolean"?r.is_featured:null,
   updatedAt:clean(r.updated_at,60),
   epc7d:num(r.epc_7d??r.epc7d),epc90d:num(r.epc_90d??r.epc90d),
   trackingUrlAvailable:Boolean(r.tracking_url||r.url)
  })).filter(r=>r.id!==null&&r.name);
  const meta=payload?.meta&&typeof payload.meta==="object"?payload.meta:{};
  return reply({success:true,source:"Cuelinks V3",dataType:"campaign-discovery-not-product-catalogue",campaigns,pagination:{page:num(meta.page)||page,perPage:num(meta.per_page)||records.length,total:num(meta.total),totalPages:num(meta.total_pages),nextPage:num(meta.next_page)},returnedFields:Object.keys(records[0]||{}).slice(0,60),note:"Campaign access status and EPC are shown only when supplied by Cuelinks. Campaign discovery does not establish publisher approval or product-price verification."});
 }catch(error){return reply({success:false,stage:error?.name==="AbortError"?"timeout":"network",message:error?.name==="AbortError"?"Cuelinks campaign request timed out.":"Cuelinks campaign request failed."},502)}
 finally{clearTimeout(timer)}
}