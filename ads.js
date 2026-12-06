/* AQVERO Monetag integration.
   One tag request per 2 minutes in a visible tab; first request after 45 seconds.
   Popunder tags receive priority. Monetag controls fill, frequency caps and impressions. */
(() => {
  'use strict';
  const LAST_KEY='aq_ads_last_load_v1';
  const START_KEY='aq_ads_session_started';
  const ROTATION_KEY='aq_ads_tag_rotation_v3';
  const get=k=>{try{return sessionStorage.getItem(k)}catch(_){return null}};
  const set=(k,v)=>{try{sessionStorage.setItem(k,v)}catch(_){}};
  const started=Number(get(START_KEY))||Date.now();
  set(START_KEY,String(started));

  // Popunders are deliberately weighted first. Other confirmed formats and
  // Multitags remain in rotation; never inject all zones simultaneously.
  const TAGS=[
    {type:'zone',zone:'12434210',src:'https://al5sm.com/tag.min.js',format:'popunder'},
    {type:'zone',zone:'12433383',src:'https://al5sm.com/tag.min.js',format:'popunder'},
    {type:'multitag',zone:'321347'},
    {type:'zone',zone:'12434210',src:'https://al5sm.com/tag.min.js',format:'popunder'},
    {type:'zone',zone:'12433383',src:'https://al5sm.com/tag.min.js',format:'popunder'},
    {type:'multitag',zone:'321342'},
    {type:'zone',zone:'12434207',src:'https://nap5k.com/tag.min.js',format:'well-to-do'},
    {type:'url',src:'https://5gvci.com/act/files/tag.min.js?z=12434214',format:'push'},
    {type:'zone',zone:'12434203',src:'https://n6wxm.com/vignette.min.js',format:'vignette'},
    {type:'zone',zone:'12436658',src:'https://al5sm.com/tag.min.js',format:'unconfirmed'}
  ];

  let timer=null;
  function injectNextTag(){
    const next=Number(get(ROTATION_KEY)||0)%TAGS.length;
    const tag=TAGS[next];
    set(ROTATION_KEY,String((next+1)%TAGS.length));
    const s=document.createElement('script');
    if(tag.type==='multitag'){
      s.src='https://quge5.com/88/tag.min.js';
      s.dataset.zone=tag.zone;
    } else if(tag.type==='url'){
      s.src=tag.src;
    } else {
      s.src=tag.src;
      s.dataset.zone=tag.zone;
    }
    s.async=true;
    s.setAttribute('data-cfasync','false');
    (document.head||document.documentElement).appendChild(s);
    set(LAST_KEY,String(Date.now()));
  }
  function schedule(){
    if(timer!==null)clearTimeout(timer);
    timer=null;
    if(document.visibilityState!=='visible')return;
    const last=Number(get(LAST_KEY)||0);
    const firstDelay=Math.max(0,45000-(Date.now()-started));
    const cooldownDelay=last?Math.max(0,120000-(Date.now()-last)):0;
    timer=setTimeout(()=>{
      timer=null;
      if(document.visibilityState==='visible')injectNextTag();
      schedule();
    },Math.max(firstDelay,cooldownDelay));
  }
  schedule();
  document.addEventListener('visibilitychange',schedule);

  // Optional direct-link sponsorship after a successful tool output.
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
