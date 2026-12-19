const HEADERS = {"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"};
function json(data,status=200){return new Response(JSON.stringify(data),{status,headers:HEADERS});}
function asinFrom(url){const match=url.pathname.match(/\/(?:dp|gp\/(?:product|aw\/d)|product|exec\/obidos\/ASIN)\/([A-Z0-9]{10})(?:[/?]|$)/i)||url.searchParams.get("asin")?.match(/^([A-Z0-9]{10})$/i);return match?(match[1]||match[0]).toUpperCase():"";}
export async function onRequestPost({request}){
 const origin=request.headers.get("origin");
 if(origin){try{if(new URL(origin).origin!==new URL(request.url).origin)return json({success:false,message:"Cross-site requests are not accepted."},403)}catch{return json({success:false,message:"Invalid request origin."},403)}}
 if(request.headers.get("sec-fetch-site")==="cross-site")return json({success:false,message:"Cross-site requests are not accepted."},403);
 if(!request.headers.get("content-type")?.toLowerCase().includes("application/json"))return json({success:false,message:"Send a JSON request."},415);
 let body;try{const raw=await request.text();if(raw.length>2048)return json({success:false,message:"Request is too large."},413);body=JSON.parse(raw)}catch{return json({success:false,message:"Send a valid short product link."},400)}
 let input;try{input=new URL(typeof body?.url==="string"?body.url:"")}catch{return json({success:false,message:"Enter a valid HTTPS Amazon short link."},400)}
 if(input.protocol!=="https:"||input.username||input.password||input.port||!["amzn.in","www.amzn.in"].includes(input.hostname.toLowerCase()))return json({success:false,message:"Only HTTPS amzn.in short links can be resolved."},400);
 try{
  const response=await fetch(input.href,{method:"GET",redirect:"follow",headers:{"user-agent":"Mozilla/5.0 (compatible; AQVEROProductResolver/1.0)","accept":"text/html,application/xhtml+xml","range":"bytes=0-0"},signal:AbortSignal.timeout(12000)});
  const finalUrl=new URL(response.url||input.href);
  if(finalUrl.protocol!=="https:"||!["amazon.in","www.amazon.in","m.amazon.in"].includes(finalUrl.hostname.toLowerCase()))return json({success:false,message:"Amazon did not redirect this short link to an Amazon India product page."},422);
  const asin=asinFrom(finalUrl);
  if(!asin)return json({success:false,message:"The Amazon destination was reached, but its product ASIN could not be extracted. Open the original link and copy the full product page URL."},422);
  return json({success:true,market:"IN",asin,productUrl:"https://www.amazon.in/dp/"+asin,source:"Amazon short-link redirect"});
 }catch(error){return json({success:false,message:error?.name==="TimeoutError"?"Amazon short-link resolution timed out. Try the full Amazon product URL.":"Amazon short-link could not be resolved from the server. Open it and paste the full Amazon product URL instead."},502)}
}
