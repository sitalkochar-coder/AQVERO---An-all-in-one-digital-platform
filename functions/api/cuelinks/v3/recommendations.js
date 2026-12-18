/** Cuelinks campaign recommendations ranked by provider-reported EPC.
 * EPC is a historical network metric, not a guaranteed AQVERO payout.
 * Results remain campaign discovery, never product inventory.
 */
const H={"content-type":"application/json; charset=utf-8","cache-control":"public, max-age=300","x-content-type-options":"nosniff"};
const json=(v,s=200)=>new Response(JSON.stringify(v),{status:s,headers:H});
const clean=(v,n=120)=>typeof v==="string"?v.replace(/[\u0000-\u001f\u007f]/g,"").slice(0,n):null;
const num=v=>{const n=Number(v);return Number.isFinite(n)?n:null};
const domainOnly=v=>{if(typeof v!=="string"||!v.trim())return null;try{const raw=v.trim();const u=new URL(raw.includes("://")?raw:"https://"+raw);return ["http:","https:"].includes(u.protocol)?u.hostname.toLowerCase().slice(0,180):null}catch{return null}};
export async function onRequestGet({request,env}){
 const key=typeof env.CUELINKS_FULL_ACCESS_API_KEY==="string"&&env.CUELINKS_FULL_ACCESS_API_KEY.trim()?env.CUELINKS_FULL_ACCESS_API_KEY.trim():typeof env.CUELINKS_API_KEY==="string"?env.CUELINKS_API_KEY.trim():"";
 if(!key)return json({success:false,message:"Cuelinks campaign intelligence is not configured."},503);
 const u=new URL(request.url),country=(u.searchParams.get("country")||"").trim().slice(0,3),category=(u.searchParams.get("category")||"").trim().slice(0,80);
 const limit=Math.max(1,Math.min(20,Number(u.searchParams.get("limit")||"10")));
 if(!Number.isInteger(limit))return json({success:false,message:"limit must be an integer from 1 to 20."},400);
 const params=new URLSearchParams({access_status:"open",sort:"epc_7d",order:"desc",per_page:"100",page:"1"});
 if(country)params.set("country",country);
 if(category)params.set("category",category);
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 try{
  const upstream=await fetch("https://developers.cuelinks.com/pub_api/v3/campaigns?"+params.toString(),{headers:{Authorization:"Token "+key,Accept:"application/json"},signal:controller.signal});
  let payload;try{payload=await upstream.json()}catch{return json({success:false,stage:"provider-response",message:"Cuelinks returned an unreadable campaigns response."},502)}
  if(!upstream.ok)return json({success:false,stage:"provider-error",providerStatus:upstream.status,message:"Cuelinks rejected the recommendation query."},502);
  const rows=Array.isArray(payload?.data)?payload.data:Array.isArray(payload?.campaigns)?payload.campaigns:Array.isArray(payload?.data?.campaigns)?payload.data.campaigns:null;
  if(!rows)return json({success:false,stage:"response-shape",message:"Cuelinks campaign response did not contain a recognized campaign list."},502);
  const recommendations=rows.map(r=>({id:num(r.id),name:clean(r.name||r.campaign_name||r.title),domain:domainOnly(r.domain||r.website),accessStatus:clean(r.access_status||r.status,40),epc7d:num(r.epc_7d??r.epc7d),epc90d:num(r.epc_90d??r.epc90d),payoutType:clean(r.payout_type,60),payout:num(r.payout),payoutCurrency:clean(r.payout_currency,12),categories:Array.isArray(r.categories)?r.categories.map(x=>clean(typeof x==="string"?x:x?.name,60)).filter(Boolean).slice(0,8):[],countries:Array.isArray(r.countries)?r.countries.map(x=>clean(typeof x==="string"?x:x?.name,20)).filter(Boolean).slice(0,8):[],deeplinkAllowed:typeof r.deeplink_allowed==="boolean"?r.deeplink_allowed:null,trackingUrlAvailable:Boolean(r.tracking_url)})).filter(r=>r.id!==null&&r.name);
  recommendations.sort((a,b)=>(b.epc7d??-1)-(a.epc7d??-1));
  return json({success:true,source:"Cuelinks V3",ranking:"provider-reported EPC 7-day descending",filters:{accessStatus:"open",country:country||null,category:category||null},recommendations:recommendations.slice(0,limit),returned:recommendations.length,note:"EPC is a historical network metric, not a guaranteed AQVERO earning or proof of publisher approval. Confirm campaign eligibility before promoting. Campaigns are not product listings."});
 }catch(error){return json({success:false,stage:error?.name==="AbortError"?"timeout":"network",message:error?.name==="AbortError"?"Cuelinks recommendation query timed out.":"Cuelinks recommendation query failed."},502)}
 finally{clearTimeout(timer)}
}