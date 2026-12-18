import { proxyCuelinksV3 } from "../../../_shared/cuelinks-v3.js";
export async function onRequestGet({request,env}) {
 return proxyCuelinksV3({request,env,path:"invoices",queryAllowlist:["from","to","start_date","end_date","month","year","page","per_page","cursor"]});
}