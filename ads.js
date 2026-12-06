/* AQVERO Monetag placements.
   Loads after 60 seconds on public landing pages. No forced navigation,
   no push-permission prompts, and no ads inside active tools or auctions. */
(() => {
  'use strict';
  const LAST_KEY='aq_ads_last_load_v1';
  const startedKey='aq_ads_session_started';
  const get=k=>{try{return sessionStorage.getItem(k)}catch(_){return null}};
  const set=(k,v)=>{try{sessionStorage.setItem(k,v)}catch(_){}};
  const started=Number(get(startedKey))||Date.now();
  set(startedKey,String(started));
  const path=location.pathname.replace(/index\.html$/,'');
  const allowed=path==='/'||path==='/tools/'||path==='/games/';
  if(!allowed||document.visibilityState==='hidden')return;
  const lastLoaded=Number(get(LAST_KEY)||0);
  if(Date.now()-lastLoaded<5*60*1000)return;

  function inject(src,zone,attribute='zone'){
    const s=document.createElement('script');
    s.dataset[attribute]=zone;
    s.src=src;s.async=true;s.setAttribute('data-cfasync','false');
    (document.head||document.documentElement).appendChild(s);
  }
  function load(){
    if(document.visibilityState!=='visible'||Date.now()-Number(get(LAST_KEY)||0)<5*60*1000)return;
    set(LAST_KEY,String(Date.now()));
    // Multitag and display placements. Monetag decides availability/fill.
    inject('https://quge5.com/88/tag.min.js','321347');
    inject('https://nap5k.com/tag.min.js','12434207');
    inject('https://n6wxm.com/vignette.min.js','12434203');
    // One user-approved OnClick zone per session; never stack both popunder zones.
    const popZone=get('aq_pop_zone_next')==='12433383'?'12433383':'12434210';
    set('aq_pop_zone_next',popZone==='12434210'?'12433383':'12434210');
    inject('https://al5sm.com/tag.min.js',popZone);
  }
  const wait=Math.max(0,60000-(Date.now()-started));
  window.setTimeout(load,wait);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&Date.now()-started>=60000)load()});
  window.AQVEROAds=window.AQVEROAds||{};
  window.AQVEROAds.outputReady=function(detail={}){
    const target=detail.container;
    if(!(target instanceof Element)||target.querySelector(':scope > [data-aqvero-sponsored]'))return false;
    const box=document.createElement('aside');
    box.dataset.aqveroSponsored='true';
    box.style.cssText='margin:14px 0;padding:13px 15px;border:1px solid #354461;border-radius:12px;background:#111b30;color:#aab5ca;font:13px/1.5 system-ui,sans-serif';
    const label=document.createElement('strong');label.textContent='Sponsored';
    const link=document.createElement('a');link.href='https://uplcm.com/4/12434201';link.target='_blank';link.rel='sponsored noopener noreferrer';link.textContent=' Explore this optional offer ↗';link.style.cssText='color:#b5a8ff;font-weight:700';
    const note=document.createElement('div');note.textContent='Optional. Your result and download remain available.';
    box.append(label,link,note);target.append(box);return true;
  };
  window.addEventListener('aqvero:output-ready',e=>window.AQVEROAds.outputReady(e.detail||{}));
})();
