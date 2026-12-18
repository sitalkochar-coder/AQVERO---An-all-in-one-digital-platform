import { proxyCuelinksV3 } from "../../../../_shared/cuelinks-v3.js";
export async function onRequestGet({request,env}) {
 return proxyCuelinksV3({request,env,path:"reports/performance",queryAllowlist:["from","to","start_date","end_date","campaign_id","channel_id","subid","sub_id","group_by","page","per_page"]});
}