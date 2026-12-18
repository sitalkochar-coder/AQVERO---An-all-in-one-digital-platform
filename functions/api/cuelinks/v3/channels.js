import { proxyCuelinksV3 } from "../../../_shared/cuelinks-v3.js";
/** Protected publisher-channel lookup. Channel identifiers are sensitive account metadata. */
export async function onRequestGet({request,env}) {
 return proxyCuelinksV3({request,env,path:"channels",queryAllowlist:["page","per_page","cursor"]});
}