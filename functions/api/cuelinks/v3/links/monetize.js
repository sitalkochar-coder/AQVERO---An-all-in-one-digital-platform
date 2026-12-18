/** Protected Cuelinks V3 AI link monetization proxy.
 * Forwards the documented provider JSON body without exposing the API key.
 * Requires CUELINKS_CONTROL_ACCESS_TOKEN.
 */
const H={"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"};
const json=(v,s=200)=>new Response(JSON.stringify(v),{status:s,headers:H});
function authorized(request,env){
 const expected=typeof env.CUELINKS_CONTROL_ACCESS_TOKEN==="string"?env.CUELINKS_CONTROL_ACCESS_TOKEN:"";
 const supplied=request.headers.get("x-aqvero-control-token")||"";
 return Boolean(expected&&supplied&&expected.length===supplied.length&&[...expected].every((c,i)=>c===supplied[i]));
}
export async function onRequestPost({request,env}){
 if(!env.CUELINKS_CONTROL_ACCESS_TOKEN)return json({success:false,stage:"configuration",message:"Set CUELINKS_CONTROL_ACCESS_TOKEN in Cloudflare Secrets."},503);
 if(!authorized(request,env))return json({success:false,message:"Authentication required."},401);
 const key=typeof env.CUELINKS_FULL_ACCESS_API_KEY==="string"&&env.CUELINKS_FULL_ACCESS_API_KEY.trim()?env.CUELINKS_FULL_ACCESS_API_KEY.trim():typeof env.CUELINKS_API_KEY==="string"?env.CUELINKS_API_KEY.trim():"";
 if(!key)return json({success:false,message:"Cuelinks API key is not configured."},503);
 const length=Number(request.headers.get("content-length")||0);
 if(length>16384)return json({success:false,message:"Request body exceeds 16 KB."},413);
 let body;try{const raw=await request.text();if(raw.length>16384)return json({success:false,message:"Request body exceeds 16 KB."},413);body=JSON.parse(raw)}catch{return json({success:false,message:"A valid JSON request body is required."},400)}
 if(!body||typeof body!=="object"||Array.isArray(body))return json({success:false,message:"JSON body must be an object."},400);
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
 try{
  const upstream=await fetch("https://developers.cuelinks.com/pub_api/v3/links/monetize",{method:"POST",headers:{Authorization:"Token "+key,Accept:"application/json","Content-Type":"application/json"},body:JSON.stringify(body),signal:controller.signal});
  const raw=await upstream.text();let payload;try{payload=JSON.parse(raw)}catch{return json({success:false,stage:"provider-response",providerStatus:upstream.status,message:"Cuelinks returned a non-JSON response."},502)}
  if(!upstream.ok)return json({success:false,stage:"provider-error",providerStatus:upstream.status,message:typeof payload?.message==="string"?payload.message.slice(0,240):"Cuelinks rejected link monetization."},502);
  return json({success:true,source:"Cuelinks V3",data:payload,providerStatus:upstream.status});
 }catch(error){return json({success:false,stage:error?.name==="AbortError"?"timeout":"network",message:error?.name==="AbortError"?"Cuelinks request timed out.":"Cuelinks request failed."},502)}
 finally{clearTimeout(timer)}
}