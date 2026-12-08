/**
 * Secure AJIO / Trackier deeplink proxy for AQVERO.
 * Required Pages environment variables:
 *   AJIO_TRACKIER_API_KEY (secret)
 *   AJIO_TRACKIER_CAMPAIGN_ID
 * API credentials remain server-side; this endpoint is not exposed as a user-facing generator.
 */
const JSON_HEADERS={"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"};
function json(data,status=200){return new Response(JSON.stringify(data),{status,headers:JSON_HEADERS});}
function findTrackingLink(value,originalUrl){
 const preferred=new Set(["deeplink","deep_link","deeplinkurl","deep_link_url","tracking_url","trackingurl","tracking_link","trackinglink","click_url","clickurl","short_url","shorturl","generated_url","generatedurl","affiliate_url","affiliateurl"]),seen=new Set();
 function visit(node,depth=0){if(!node||depth>8||typeof node!=="object"||seen.has(node))return null;seen.add(node);
  if(Array.isArray(node)){for(const item of node){const found=visit(item,depth+1);if(found)return found;}return null;}
  for(const [key,item] of Object.entries(node)){if(preferred.has(key.toLowerCase())&&typeof item==="string"){try{const u=new URL(item);if(["http:","https:"].includes(u.protocol)&&u.href!==originalUrl)return u.href;}catch{}}}
  for(const item of Object.values(node)){const found=visit(item,depth+1);if(found)return found;}return null;
 }return visit(value);
}
export async function onRequestPost({request,env}){
 const apiKey=env.AJIO_TRACKIER_API_KEY,campaignId=env.AJIO_TRACKIER_CAMPAIGN_ID;
 if(!apiKey||!campaignId)return json({error:"AJIO affiliate integration is not configured."},503);
 let body;try{body=await request.json();}catch{return json({error:"Send valid JSON."},400);}
 const rawUrl=typeof body?.url==="string"?body.url.trim():"";if(!rawUrl||rawUrl.length>2048)return json({error:"A valid AJIO product URL is required."},400);
 let productUrl;try{productUrl=new URL(rawUrl);}catch{return json({error:"The product URL is invalid."},400);}
 const host=productUrl.hostname.toLowerCase();
 if(!["http:","https:"].includes(productUrl.protocol)||!(host==="ajio.com"||host.endsWith(".ajio.com"))||productUrl.username||productUrl.password)return json({error:"Only public URLs hosted on ajio.com are accepted."},400);
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),20000);
 try{
  const upstream=await fetch("https://api.trackier.com/v2/publishers/bulk-deeplink",{method:"POST",headers:{"X-Api-Key":apiKey,"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({deeplinks:[{url:productUrl.href}],campaignIds:[String(campaignId)],adParams:{p2:"AQVERO"},encodeURL:false}),signal:controller.signal});
  const raw=await upstream.text();let result;try{result=JSON.parse(raw);}catch{result={message:raw.slice(0,500)};}
  if(!upstream.ok)return json({error:"The affiliate provider rejected the request.",providerStatus:upstream.status,details:typeof result?.message==="string"?result.message.slice(0,400):undefined},502);
  const deeplink=findTrackingLink(result,productUrl.href);if(!deeplink)return json({error:"Provider response did not contain a recognised tracking link."},502);
  return json({success:true,deeplink});
 }catch(error){return json({error:error?.name==="AbortError"?"The affiliate provider timed out.":"Could not reach the affiliate provider."},502);}
 finally{clearTimeout(timeout);}
}