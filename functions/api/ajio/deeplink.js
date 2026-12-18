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
  for(const [key,item] of Object.entries(node)){if(preferred.has(key.toLowerCase())&&typeof item==="string"){try{const u=new URL(item);if(u.protocol==="https:"&&!u.username&&!u.password&&u.href!==originalUrl)return u.href;}catch{}}}
  for(const item of Object.values(node)){const found=visit(item,depth+1);if(found)return found;}return null;
 }return visit(value);
}
function unwrapCampaignList(payload){
 let node=payload;
 for(let depth=0;depth<8&&node&&typeof node==="object";depth++){
  if(Array.isArray(node.campaigns))return node.campaigns;
  if(node.data&&typeof node.data==="object"){node=node.data;continue;}
  break;
 }
 return null;
}
let cachedAjioCampaign=null;
function findAjioCampaign(payload){
 const campaigns=unwrapCampaignList(payload);
 if(!Array.isArray(campaigns))throw new Error("Trackier campaign response did not contain a campaigns array.");
 const matches=campaigns.filter(item=>{
  if(!item||typeof item!=="object")return false;
  const title=typeof item.title==="string"?item.title.trim().toLowerCase():"";
  return title.includes("ajio")&&item.id!==undefined&&item.id!==null&&String(item.id).trim()!=="";
 });
 if(matches.length!==1)throw new Error(matches.length>1?"More than one AJIO campaign record was returned; campaign selection needs clarification.": "No AJIO campaign with an identifiable campaign ID was found in your Trackier publisher account.");
 const campaign=matches[0];
 return {id:String(campaign.id).trim(),title:campaign.title,landingPageIds:Array.isArray(campaign.landing_pages)?campaign.landing_pages.map(page=>page&&page.id!==undefined?String(page.id):null).filter(Boolean):[]};
}
async function resolveCampaign(apiKey,signal){
 if(cachedAjioCampaign&&cachedAjioCampaign.key===apiKey&&cachedAjioCampaign.expires>Date.now())return cachedAjioCampaign.value;
 const url=new URL("https://api.trackier.com/v2/publisher/campaigns");url.searchParams.set("apiKey",apiKey);url.searchParams.set("limit","1000");url.searchParams.set("page","1");
 const response=await fetch(url.toString(),{headers:{"Accept":"application/json","X-Api-Key":apiKey},signal});
 const raw=await response.text();let data;try{data=JSON.parse(raw);}catch{data={message:raw.slice(0,300)};}
 if(!response.ok){const error=new Error("Trackier campaign lookup failed.");error.providerStatus=response.status;error.providerDetails=typeof data?.message==="string"?data.message.slice(0,400):typeof data?.error==="string"?data.error.slice(0,400):"Trackier returned an unsuccessful campaign-list response.";throw error;}
 const campaign=findAjioCampaign(data);
 cachedAjioCampaign={key:apiKey,value:campaign,expires:Date.now()+15*60*1000};
 return campaign;
}
export async function onRequestPost({request,env}){
 const origin=request.headers.get("origin");
 if(origin){try{if(new URL(origin).origin!==new URL(request.url).origin)return json({error:"Cross-site requests are not accepted."},403);}catch{return json({error:"Invalid request origin."},403);}}
 if(request.headers.get("sec-fetch-site")==="cross-site")return json({error:"Cross-site requests are not accepted."},403);
 if(!request.headers.get("content-type")?.toLowerCase().includes("application/json"))return json({error:"Send a JSON request."},415);
 const apiKey=env.AJIO_TRACKIER_API_KEY;
 if(typeof apiKey!=="string"||!apiKey.trim())return json({error:"Trackier API key is not configured in Cloudflare Pages."},503);
 let rawBody;try{rawBody=await request.text();if(rawBody.length>4096)return json({error:"Request is too large."},413);}catch{return json({error:"Send valid JSON."},400);}
 let body;try{body=JSON.parse(rawBody);}catch{return json({error:"Send valid JSON."},400);}
 const rawUrl=typeof body?.url==="string"?body.url.trim():"";if(!rawUrl||rawUrl.length>2048)return json({error:"A valid AJIO product URL is required."},400);
 let productUrl;try{productUrl=new URL(rawUrl);}catch{return json({error:"The product URL is invalid."},400);}
 const host=productUrl.hostname.toLowerCase();
 if(productUrl.protocol!=="https:"||!(host==="ajio.com"||host==="www.ajio.com"||host==="m.ajio.com")||productUrl.port||productUrl.username||productUrl.password)return json({error:"Only public HTTPS product URLs on ajio.com are accepted."},400);
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),20000);
 try{
  const campaign=await resolveCampaign(apiKey,controller.signal);const campaignId=campaign.id;
  const upstream=await fetch("https://api.trackier.com/v2/publishers/bulk-deeplink",{method:"POST",headers:{"X-Api-Key":apiKey,"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({deeplinks:[{url:productUrl.href,campaignIds:[String(campaignId)]}],adnParams:{p2:"AQVERO"},encodeURL:false}),signal:controller.signal});
  const raw=await upstream.text();let result;try{result=JSON.parse(raw);}catch{result={message:raw.slice(0,500)};}
  if(!upstream.ok)return json({error:"Trackier rejected the deeplink request.",providerStatus:upstream.status,details:typeof result?.message==="string"?result.message.slice(0,400):undefined},502);
  const deeplink=findTrackingLink(result,productUrl.href);if(!deeplink){let diagnostic="Trackier returned HTTP 200, but its response did not include a recognised affiliate URL.";try{const preview=JSON.stringify(result);if(preview)diagnostic+=" Response preview: "+preview.slice(0,900);}catch{}return json({error:"Trackier response did not contain a recognised tracking link.",providerStatus:upstream.status,details:diagnostic},502);}
  return json({success:true,deeplink});
 }catch(error){return json({error:error?.name==="AbortError"?"Trackier request timed out.":error?.message||"Could not reach Trackier.",...(Number.isFinite(error?.providerStatus)?{providerStatus:error.providerStatus}:{}),...(error?.providerDetails?{details:error.providerDetails}:{})},502);}
 finally{clearTimeout(timeout);}
}