import { proxyCuelinksV3 } from "../../../_shared/cuelinks-v3.js";
export async function onRequestGet({request,env}) {
 return proxyCuelinksV3({request,env,path:"transactions",queryAllowlist:["from","to","start_date","end_date","cursor","limit","per_page","page","campaign_id","channel_id","subid","sub_id"]});
}