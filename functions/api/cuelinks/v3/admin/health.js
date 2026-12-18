function constantTimeTokenMatch(expected,supplied){if(!expected||!supplied||expected.length>4096||supplied.length>4096)return false;const a=new TextEncoder().encode(expected),b=new TextEncoder().encode(supplied);let diff=a.length^b.length;const n=Math.max(a.length,b.length);for(let i=0;i<n;i++)diff|=(a[i]||0)^(b[i]||0);return diff===0;}
/** Authenticated operational check for AQVERO's Cuelinks V3 connection. */
const H={"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"};
const json=(v,s=200)=>new Response(JSON.stringify(v),{status:s,headers:H});
export async function onRequestGet({request,env}){
 const expected=typeof env.CUELINKS_CONTROL_ACCESS_TOKEN==="string"?env.CUELINKS_CONTROL_ACCESS_TOKEN:"";
 const supplied=request.headers.get("x-aqvero-control-token")||"";
 if(!expected)return json({success:false,stage:"configuration",message:"CUELINKS_CONTROL_ACCESS_TOKEN is not configured."},503);
 if(!constantTimeTokenMatch(expected,supplied))return json({success:false,message:"Authentication required."},401);
 const key=typeof env.CUELINKS_FULL_ACCESS_API_KEY==="string"&&env.CUELINKS_FULL_ACCESS_API_KEY.trim()?env.CUELINKS_FULL_ACCESS_API_KEY.trim():typeof env.CUELINKS_API_KEY==="string"?env.CUELINKS_API_KEY.trim():"";
 if(!key)return json({success:false,stage:"configuration",message:"Cuelinks API key is not configured."},503);
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
 try{
  const upstream=await fetch("https://developers.cuelinks.com/pub_api/v3/ping",{headers:{Authorization:"Token "+key,Accept:"application/json"},signal:controller.signal});
  let payload;try{payload=await upstream.json()}catch{return json({success:false,stage:"provider-response",providerStatus:upstream.status,message:"Cuelinks returned an unreadable ping response."},502)}
  if(!upstream.ok)return json({success:false,stage:"provider-authentication",providerStatus:upstream.status,message:"Cuelinks authentication check failed."},502);
  return json({success:true,stage:"authenticated-health-check",providerStatus:upstream.status,providerStatusField:typeof payload?.status==="string"?payload.status:null,credentialSource:env.CUELINKS_FULL_ACCESS_API_KEY?"full-access-key":"standard-key",message:"AQVERO control token accepted and Cuelinks V3 authentication succeeded. No credentials returned."});
 }catch(error){return json({success:false,stage:error?.name==="AbortError"?"timeout":"network",message:error?.name==="AbortError"?"Cuelinks health check timed out.":"Cuelinks health check failed."},502)}
 finally{clearTimeout(timer)}
}