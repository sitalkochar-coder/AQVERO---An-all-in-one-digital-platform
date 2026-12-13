/**
 * Secure AJIO / Trackier deeplink proxy for AQVERO.
 * Required Pages environment variable: AJIO_TRACKIER_API_KEY (secret).
 * The AJIO campaign is discovered from the publisher campaign list; no
 * manually-entered campaign ID is required.
 */
const JSON_HEADERS={"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"};
function json(data,status=200){return new Response(JSON.stringify(data),{status,headers:JSON_HEADERS});}
function findTrackingLink(value,originalUrl){
 const preferred=new Set(["deeplink","deep_link","deeplinkurl","deep_link_url","tracking_url","trackingurl","tracking_link","trackinglink","click_url","clickurl","short_url","shorturl","generated_url","generatedurl","affiliate_url","affiliateurl","redirect_url","redirecturl","link","generatedlink","trackinglinkurl","url"]),seen=new Set();
 function visit(node,depth=0){if(!node||depth>8||typeof node!=="object"||seen.has(node))return null;seen.add(node);
  if(Array.isArray(node)){for(const item of node){const found=visit(item,depth+1);if(found)return found;}return null;}
  for(const [key,item] of Object.entries(node)){if(preferred.has(key.toLowerCase())&&typeof item==="string"){try{const u=new URL(item);if(["http:","https:"].includes(u.protocol)&&u.href!==originalUrl)return u.href;}catch{}}}
  for(const item of Object.values(node)){const found=visit(item,depth+1);if(found)return found;}return null;
 }return visit(value);
}
function findAjioCampaignId(payload){
 const idKeys=new Set(["id","_id","campaign_id","campaignid","campaignid","campaign"]);
 const seen=new Set(),candidates=[];
 function inspect(node,depth=0){
  if(!node||typeof node!=="object"||depth>12||seen.has(node))return {text:[],ids:[]};
  seen.add(node);
  const text=[],ids=[];
  if(Array.isArray(node)){
   for(const item of node){const child=inspect(item,depth+1);text.push(...child.text);ids.push(...child.ids);}
   return {text,ids};
  }
  for(const [key,value] of Object.entries(node)){
   if(typeof value==="string"||typeof value==="number"){
    text.push(String(key)+" "+String(value));
    if(idKeys.has(key.toLowerCase())&&String(value).trim())ids.push(String(value).trim());
   }else if(value&&typeof value==="object"){
    const child=inspect(value,depth+1);text.push(...child.text);ids.push(...child.ids);
   }
  }
  const combined=text.join(" ").toLowerCase();
  if(combined.includes("ajio"))candidates.push(...ids);
  return {text,ids};
 }
 inspect(payload);
 const unique=[...new Set(candidates)];
 return unique.length===1?{id:unique[0]}:{id:null,count:unique.length};
}
async function resolveCampaignId(apiKey,signal){
 const url=new URL("https://api.trackier.com/v2/publisher/campaigns");url.searchParams.set("apiKey",apiKey);url.searchParams.set("limit","1000");url.searchParams.set("page","1");url.searchParams.set("showApproved","1");
 const response=await fetch(url.toString(),{headers:{"Accept":"application/json","X-Api-Key":apiKey},signal});
 const raw=await response.text();let data;try{data=JSON.parse(raw);}catch{data={message:raw.slice(0,300)};}
 if(!response.ok){const error=new Error("Trackier campaign lookup failed.");error.providerStatus=response.status;error.providerDetails=typeof data?.message==="string"?data.message.slice(0,400):typeof data?.error==="string"?data.error.slice(0,400):"Trackier returned an unsuccessful campaign-list response.";throw error;}
 const match=findAjioCampaignId(data);
 if(!match.id)throw new Error(match.count>1?"More than one AJIO campaign matched. Campaign selection needs clarification.":"No AJIO campaign with an identifiable ID was found in your Trackier publisher account.");
 return match.id;
}
export async function onRequestPost({request,env}){
 const apiKey=env.AJIO_TRACKIER_API_KEY;
 if(!apiKey)return json({error:"Trackier API key is not configured in Cloudflare Pages."},503);
 let body;try{body=await request.json();}catch{return json({error:"Send valid JSON."},400);}
 const rawUrl=typeof body?.url==="string"?body.url.trim():"";if(!rawUrl||rawUrl.length>2048)return json({error:"A valid AJIO product URL is required."},400);
 let productUrl;try{productUrl=new URL(rawUrl);}catch{return json({error:"The product URL is invalid."},400);}
 const host=productUrl.hostname.toLowerCase();
 if(!["http:","https:"].includes(productUrl.protocol)||!(host==="ajio.com"||host.endsWith(".ajio.com"))||productUrl.username||productUrl.password)return json({error:"Only public URLs hosted on ajio.com are accepted."},400);
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),20000);
 try{
  const campaignId=await resolveCampaignId(apiKey,controller.signal);
  const upstream=await fetch("https://api.trackier.com/v2/publishers/bulk-deeplink",{method:"POST",headers:{"X-Api-Key":apiKey,"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({deeplinks:[{url:productUrl.href,campaignIds:[String(campaignId)]}],adnParams:{p2:"AQVERO"},encodeURL:false}),signal:controller.signal});
  const raw=await upstream.text();let result;try{result=JSON.parse(raw);}catch{result={message:raw.slice(0,500)};}
  if(!upstream.ok)return json({error:"Trackier rejected the deeplink request.",providerStatus:upstream.status,details:typeof result?.message==="string"?result.message.slice(0,400):undefined},502);
  const deeplink=findTrackingLink(result,productUrl.href);if(!deeplink){let diagnostic="Trackier returned HTTP 200, but its response did not include a recognised affiliate URL.";try{const preview=JSON.stringify(result);if(preview)diagnostic+=" Response preview: "+preview.slice(0,900);}catch{}return json({error:"Trackier response did not contain a recognised tracking link.",providerStatus:upstream.status,details:diagnostic},502);}
  return json({success:true,deeplink});
 }catch(error){return json({error:error?.name==="AbortError"?"Trackier request timed out.":error?.message||"Could not reach Trackier.",...(Number.isFinite(error?.providerStatus)?{providerStatus:error.providerStatus}:{}),...(error?.providerDetails?{details:error.providerDetails}:{})},502);}
 finally{clearTimeout(timeout);}
}