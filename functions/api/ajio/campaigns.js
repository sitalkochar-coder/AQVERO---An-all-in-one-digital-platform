import { requireDiagnosticAuth } from "../_lib/diagnostic-auth.js";
import { summarizeTrackierResponse } from "../../lib/trackier-schema.mjs";

/**
 * Secure Trackier publisher-campaign lookup for AQVERO.
 * Cloudflare Pages secret required: AJIO_TRACKIER_API_KEY
 */
const HEADERS={"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"};
function reply(data,status=200){return new Response(JSON.stringify(data),{status,headers:HEADERS});}
export async function onRequestGet({request,env}){
 const authResponse=await requireDiagnosticAuth(request,env);if(authResponse)return authResponse;
 const apiKey=env.AJIO_TRACKIER_API_KEY;if(!apiKey)return reply({error:"Trackier API is not configured."},503);
 const incoming=new URL(request.url),page=Math.max(1,Math.min(10000,Number.parseInt(incoming.searchParams.get("page")||"1",10)||1)),limit=Math.max(1,Math.min(1000,Number.parseInt(incoming.searchParams.get("limit")||"1000",10)||1000)),showApproved=incoming.searchParams.get("showApproved");
 const upstreamUrl=new URL("https://api.trackier.com/v2/publisher/campaigns");upstreamUrl.searchParams.set("apiKey",apiKey);upstreamUrl.searchParams.set("limit",String(limit));upstreamUrl.searchParams.set("page",String(page));if(showApproved==="0"||showApproved==="1")upstreamUrl.searchParams.set("showApproved",showApproved);
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),20000);
 try{const upstream=await fetch(upstreamUrl.toString(),{method:"GET",headers:{"Accept":"application/json","X-Api-Key":apiKey},signal:controller.signal});const raw=await upstream.text();let data;try{data=JSON.parse(raw);}catch{data={message:raw.slice(0,500)};}
  if(!upstream.ok)return reply({error:"Trackier rejected the campaign-list request.",providerStatus:upstream.status,details:typeof data?.message==="string"?data.message.slice(0,400):undefined},502);
  return reply({success:true,providerStatus:upstream.status,schema:summarizeTrackierResponse(data),message:"Trackier responded successfully. Only field names and data types are returned; campaign values and tracking URLs are withheld."});
 }catch(error){return reply({error:error?.name==="AbortError"?"Trackier campaign lookup timed out.":"AQVERO could not reach Trackier."},502);}
 finally{clearTimeout(timeout);}
}