function constantTimeTokenMatch(expected,supplied){if(!expected||!supplied||expected.length>4096||supplied.length>4096)return false;const a=new TextEncoder().encode(expected),b=new TextEncoder().encode(supplied);let diff=a.length^b.length;const n=Math.max(a.length,b.length);for(let i=0;i<n;i++)diff|=(a[i]||0)^(b[i]||0);return diff===0;}
/** Shared, access-controlled Cuelinks V3 read proxy.
 * Financial/account data is never exposed publicly. Configure
 * CUELINKS_CONTROL_ACCESS_TOKEN as a Cloudflare secret before use.
 */
const H={"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"};
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:H});
export async function proxyCuelinksV3({request,env,path,queryAllowlist=[]}){
 const expected=typeof env.CUELINKS_CONTROL_ACCESS_TOKEN==="string"?env.CUELINKS_CONTROL_ACCESS_TOKEN:"";
 const supplied=request.headers.get("x-aqvero-control-token")||"";
 if(!expected)return json({success:false,stage:"configuration",message:"Set the Cloudflare secret CUELINKS_CONTROL_ACCESS_TOKEN to enable protected Cuelinks financial endpoints."},503);
 if(!constantTimeTokenMatch(expected,supplied))return json({success:false,message:"Authentication required."},401);
 const key=typeof env.CUELINKS_FULL_ACCESS_API_KEY==="string"&&env.CUELINKS_FULL_ACCESS_API_KEY.trim()?env.CUELINKS_FULL_ACCESS_API_KEY.trim():typeof env.CUELINKS_API_KEY==="string"?env.CUELINKS_API_KEY.trim():"";
 if(!key)return json({success:false,stage:"configuration",message:"Cuelinks API key is not configured."},503);
 const incoming=new URL(request.url),params=new URLSearchParams();
 for(const name of queryAllowlist){const v=incoming.searchParams.get(name);if(v!==null&&v.trim())params.set(name,v.trim().slice(0,160))}
 const endpoint="https://developers.cuelinks.com/pub_api/v3/"+path+(params.size?"?"+params.toString():"");
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
 try{
  const upstream=await fetch(endpoint,{headers:{Authorization:"Token "+key,Accept:"application/json"},signal:controller.signal});
  const declaredSize=Number(upstream.headers.get("content-length")||0);if(declaredSize>2_000_000)return json({success:false,stage:"provider-response",providerStatus:upstream.status,message:"Cuelinks response exceeded the 2 MB safety limit. Narrow the date range or request a smaller page."},502);const raw=await upstream.text();if(raw.length>2_000_000)return json({success:false,stage:"provider-response",providerStatus:upstream.status,message:"Cuelinks response exceeded the 2 MB safety limit. Narrow the date range or request a smaller page."},502);let payload;try{payload=JSON.parse(raw)}catch{return json({success:false,stage:"provider-response",providerStatus:upstream.status,message:"Cuelinks returned a non-JSON response."},502)}
  if(!upstream.ok)return json({success:false,stage:"provider-error",providerStatus:upstream.status,message:typeof payload?.message==="string"?payload.message.slice(0,240):"Cuelinks rejected the request."},502);
  return json({success:true,source:"Cuelinks V3",endpoint:path,data:payload,providerStatus:upstream.status});
 }catch(error){return json({success:false,stage:error?.name==="AbortError"?"timeout":"network",message:error?.name==="AbortError"?"Cuelinks request timed out.":"Cuelinks request failed."},502)}
 finally{clearTimeout(timer)}
}
