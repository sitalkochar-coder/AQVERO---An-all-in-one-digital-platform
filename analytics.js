(function(){
  'use strict';
  var ID='G-DFSJ1NP9WC';
  var KEY='aqvero_analytics_consent_v1';
  var loaded=false;
  var analyticsAllowed=false;
  var tracked={engaged:false,scroll50:false,scroll90:false};
  function event(name,params){
    if(!loaded||!analyticsAllowed||typeof window.gtag!=='function')return;
    window.gtag('event',name,params||{});
  }
  function loadAnalytics(){
    if(loaded){analyticsAllowed=true;return;}
    loaded=true;
    analyticsAllowed=true;
    window.dataLayer=window.dataLayer||[];
    window.gtag=function(){window.dataLayer.push(arguments);};
    window.gtag('consent','default',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',functionality_storage:'granted',security_storage:'granted'});
    var s=document.createElement('script');
    s.async=true;
    s.src='https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(ID);
    document.head.appendChild(s);
    window.gtag('js',new Date());
    window.gtag('config',ID,{send_page_view:true,page_location:location.origin+location.pathname,allow_google_signals:false,allow_ad_personalization_signals:false});
    window.aqveroTrack=function(name,params){
      if(!/^[a-z][a-z0-9_]{1,39}$/.test(String(name||'')))return;
      event(name,params||{});
    };
    document.addEventListener('click',function(e){
      var el=e.target&&e.target.closest?e.target.closest('a'):null;
      if(!el)return;
      var url;
      try{url=new URL(el.href,location.href);}catch(err){return;}
      if(url.origin!==location.origin)return;
      var path=url.pathname;
      var kind=path.indexOf('/games/cricket-auction/')===0?'cricket_auction_navigation':path.indexOf('/games/')===0?'game_navigation':path.indexOf('/tools/')===0?'tool_navigation':'internal_navigation';
      var params={destination_path:path,page_path:location.pathname};
      var game=el.getAttribute('data-game'),category=el.getAttribute('data-category');
      if(game&&/^[a-z0-9_-]{1,32}$/.test(game))params.game_id=game;
      if(category&&/^[a-z0-9_-]{1,32}$/.test(category))params.game_category=category;
      event(kind,params);
    },true);
    document.addEventListener('click',function(e){
      var gameEl=e.target&&e.target.closest?e.target.closest('[data-game]'):null;
      if(gameEl&&gameEl.tagName!=='A'){
        var game=gameEl.getAttribute('data-game')||'';
        if(/^[a-z0-9_-]{1,32}$/.test(game))event('game_select',{game_id:game,page_path:location.pathname});
      }
    },true);
    document.addEventListener('click',function(e){
      var el=e.target&&e.target.closest?e.target.closest('[data-track]'):null;
      if(!el)return;
      var name=el.getAttribute('data-track')||'';
      if(/^[a-z][a-z0-9_]{1,39}$/.test(name))event(name,{page_path:location.pathname});
    },true);
    document.addEventListener('submit',function(e){
      var form=e.target;
      if(!form||!form.matches||!form.matches('form[data-track-submit]'))return;
      event('tracked_form_submit',{form_id:form.id||'unnamed',page_path:location.pathname});
    },true);
    setTimeout(function(){if(!tracked.engaged){tracked.engaged=true;event('engaged_30_seconds',{page_path:location.pathname});}},30000);
    window.addEventListener('scroll',function(){
      var doc=document.documentElement;
      var max=doc.scrollHeight-window.innerHeight;
      if(max<=0)return;
      var pct=Math.round((window.scrollY/max)*100);
      if(pct>=50&&!tracked.scroll50){tracked.scroll50=true;event('scroll_50',{page_path:location.pathname});}
      if(pct>=90&&!tracked.scroll90){tracked.scroll90=true;event('scroll_90',{page_path:location.pathname});}
    },{passive:true});
  }
  function save(value){
    try{localStorage.setItem(KEY,value);}catch(e){}
    analyticsAllowed=value==='accepted';
    if(loaded&&typeof window.gtag==='function')window.gtag('consent','update',{analytics_storage:analyticsAllowed?'granted':'denied'});
    var banner=document.getElementById('aq-analytics-consent');
    if(banner)banner.remove();
    if(value==='accepted')loadAnalytics();
    showSettings();
  }
  function showSettings(){
    if(document.getElementById('aq-analytics-settings'))return;
    var b=document.createElement('button');
    b.id='aq-analytics-settings';b.type='button';b.textContent='Privacy settings';
    b.style.cssText='position:fixed;left:12px;bottom:calc(var(--aqvero-bottom-ad-space,0px) + 12px + env(safe-area-inset-bottom,0px));z-index:2147483001;border:1px solid #64748b;border-radius:20px;padding:7px 11px;background:#111c30;color:#e8eef8;font:12px system-ui;opacity:.88;cursor:pointer';
    b.addEventListener('click',showBanner);document.body.appendChild(b);
  }
  function showBanner(){
    if(document.getElementById('aq-analytics-consent'))return;
    var box=document.createElement('section');box.id='aq-analytics-consent';box.setAttribute('role','dialog');box.setAttribute('aria-label','Analytics privacy choices');
    box.style.cssText='position:fixed;left:12px;right:12px;bottom:calc(var(--aqvero-bottom-ad-space,0px) + 12px + env(safe-area-inset-bottom,0px));z-index:2147483001;max-width:680px;max-height:calc(100dvh - var(--aqvero-bottom-ad-space,0px) - 24px);overflow:auto;margin:auto;padding:16px;background:#101b30;color:#f1f5fb;border:1px solid #52627d;border-radius:14px;box-shadow:0 12px 40px #0009;font:14px/1.5 system-ui';
    var p=document.createElement('p');p.textContent='AQVERO uses Google Analytics to understand how visitors use the site and improve its tools. Analytics is optional. Your choice is saved on this device. We do not send file contents, passwords or private form data.';p.style.margin='0 0 12px';
    var link=document.createElement('a');link.href='/privacy-policy.html';link.textContent='Privacy policy';link.style.cssText='color:#7cebd0;margin-right:14px';
    var actions=document.createElement('div');actions.style.cssText='display:flex;gap:8px;flex-wrap:wrap;margin-top:12px';
    function btn(label,fn,primary){var x=document.createElement('button');x.type='button';x.textContent=label;x.style.cssText='border:1px solid '+(primary?'#7cebd0':'#60708a')+';border-radius:8px;padding:9px 13px;background:'+(primary?'#7cebd0':'#1b2b45')+';color:'+(primary?'#09202a':'#f1f5fb')+';font:600 13px system-ui;cursor:pointer';x.addEventListener('click',fn);return x;}
    actions.append(btn('Accept analytics',function(){save('accepted');},true));
    actions.append(btn('Reject optional analytics',function(){save('rejected');},false));
    box.append(p,link,actions);document.body.appendChild(box);
  }
  var choice=null;try{choice=localStorage.getItem(KEY);}catch(e){}
  if(choice==='accepted')loadAnalytics();
  else analyticsAllowed=false;
  if(choice==='accepted'||choice==='rejected')showSettings();else showBanner();
})();