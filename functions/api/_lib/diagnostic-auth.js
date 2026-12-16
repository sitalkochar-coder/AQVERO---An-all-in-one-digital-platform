/** Shared fail-closed bearer guard for private AQVERO diagnostics. */
const HEADERS={"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"};
function error(message,status,extra={}){return new Response(JSON.stringify({success:false,message}),{status,headers:{...HEADERS,...extra}});}
export async function requireDiagnosticAuth(request,env){
 const expected=env?.AQVERO_DIAGNOSTIC_TOKEN;
 if(typeof expected!=="string"||expected.length<24)return error("Diagnostic authentication is not configured.",503);
 const match=/^Bearer ([^\\s]{24,512})$/.exec(request?.headers?.get("authorization")||"");
 if(!match)return error("A valid diagnostic bearer token is required.",401,{"www-authenticate":"Bearer"});
 const encoder=new TextEncoder();
 const [a,b]=await Promise.all([crypto.subtle.digest("SHA-256",encoder.encode(expected)),crypto.subtle.digest("SHA-256",encoder.encode(match[1]))]);
 const left=new Uint8Array(a),right=new Uint8Array(b);let diff=0;
 for(let i=0;i<left.length;i++)diff|=left[i]^right[i];
 return diff===0?null:error("A valid diagnostic bearer token is required.",401,{"www-authenticate":"Bearer"});
}
