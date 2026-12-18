/** AQVERO Cuelinks V3 credential and publisher diagnostic.
 * Uses the existing full-access key first, then the standard key.
 * Read-only: never returns credentials or sensitive publisher fields.
 */
const HEADERS={"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"};
const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:HEADERS});
export async function onRequestGet({env}){
 const key=typeof env.CUELINKS_FULL_ACCESS_API_KEY==="string"&&env.CUELINKS_FULL_ACCESS_API_KEY.trim()?env.CUELINKS_FULL_ACCESS_API_KEY.trim():typeof env.CUELINKS_API_KEY==="string"?env.CUELINKS_API_KEY.trim():"";
 if(!key)return reply({success:false,stage:"configuration",message:"No existing Cuelinks API key is configured."},503);
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
 try{
  const upstream=await fetch("https://developers.cuelinks.com/pub_api/v3/ping",{headers:{Authorization:"Token "+key,Accept:"application/json"},signal:controller.signal});
  const raw=await upstream.text();let payload;
  try{payload=JSON.parse(raw)}catch{return reply({success:false,stage:"provider-response",providerStatus:upstream.status,message:"Cuelinks returned a non-JSON response."},502)}
  if(!upstream.ok)return reply({success:false,stage:"authentication-or-permission",providerStatus:upstream.status,message:typeof payload?.message==="string"?payload.message.slice(0,240):"Cuelinks rejected the ping request."},502);
  const data=payload?.data&&typeof payload.data==="object"?payload.data:payload;
  const safe={};
  for(const field of ["success","status","publisher_name","publisher_id","account_type","message"]){
   const value=data?.[field];if(["string","number","boolean"].includes(typeof value))safe[field]=field==="publisher_id"?"[redacted]":typeof value==="string"?value.slice(0,160):value;
  }
  return reply({success:true,stage:"authenticated-read",providerStatus:upstream.status,credentialSource:env.CUELINKS_FULL_ACCESS_API_KEY?"full-access-key":"standard-key",providerFields:Object.keys(data||{}).slice(0,30),publisher:safe,message:"Cuelinks V3 ping succeeded. Credentials remain server-side."});
 }catch(error){return reply({success:false,stage:error?.name==="AbortError"?"timeout":"network",message:error?.name==="AbortError"?"Cuelinks ping timed out.":"Cuelinks ping could not be reached."},502)}
 finally{clearTimeout(timer)}
}