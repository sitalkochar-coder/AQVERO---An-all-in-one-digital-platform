(function(){
  'use strict';
  var ID='G-DFSJ1NP9WC';
  var ADS='ca-pub-3689176550968742';
  var KEY='aqvero_privacy_choice_v2';
  var analyticsLoaded=false,adsLoaded=false;
  function activate(allowAds){
    window.dataLayer=window.dataLayer||[];
    if(!window.gtag)window.gtag=function(){window.dataLayer.push(arguments);};
    window.gtag('consent','default',{
      analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',
      ad_personalization:'denied',functionality_storage:'granted',security_storage:'granted'
    });
    window.gtag('consent','update',{
      analytics_storage:'granted',
      ad_storage:allowAds?'granted':'denied',
      ad_user_data:allowAds?'granted':'denied',
      ad_personalization:allowAds?'granted':'denied'
    });
    if(!analyticsLoaded){
      analyticsLoaded=true;
      window.gtag('js',new Date());
      window.gtag('config',ID,{
        send_page_view:true,page_location:location.origin+location.pathname,
        allow_google_signals:false,allow_ad_personalization_signals:!!allowAds
      });
      var s=document.createElement('script');
      s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(ID);
      document.head.appendChild(s);
    }
    if(allowAds&&!adsLoaded){
      adsLoaded=true;
      var a=document.createElement('script');
      a.async=true;a.crossOrigin='anonymous';
      a.src='https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client='+encodeURIComponent(ADS);
      document.head.appendChild(a);
    }
  }
  function save(value){
    try{localStorage.setItem(KEY,value);}catch(e){}
    var banner=document.getElementById('aq-analytics-consent');
    if(banner)banner.remove();
    if(value==='all')activate(true);
    else if(value==='analytics')activate(false);
    else if(window.gtag)window.gtag('consent','update',{
      analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'
    });
    showSettings();
  }
  function showSettings(){
    if(document.getElementById('aq-analytics-settings'))return;
    var b=document.createElement('button');
    b.id='aq-analytics-settings';b.type='button';b.textContent='Privacy settings';
    b.style.cssText='position:fixed;left:12px;bottom:12px;z-index:9998;border:1px solid #64748b;border-radius:20px;padding:7px 11px;background:#111c30;color:#e8eef8;font:12px system-ui;opacity:.88;cursor:pointer';
    b.addEventListener('click',showBanner);document.body.appendChild(b);
  }
  function showBanner(){
    if(document.getElementById('aq-analytics-consent'))return;
    var box=document.createElement('section');box.id='aq-analytics-consent';
    box.setAttribute('role','dialog');box.setAttribute('aria-label','Privacy choices');
    box.setAttribute('aria-modal','false');
    box.style.cssText='position:fixed;left:12px;right:12px;bottom:12px;z-index:9999;max-width:680px;margin:auto;padding:16px;background:#101b30;color:#f1f5fb;border:1px solid #52627d;border-radius:14px;box-shadow:0 12px 40px #0009;font:14px/1.5 system-ui';
    var p=document.createElement('p');
    p.textContent='Choose whether AQVERO may load optional Google Analytics and Google AdSense. Ads may use cookies or similar identifiers depending on your location and Google settings. Your choice is saved on this device. We do not send file contents, passwords or private form data to these services.';
    p.style.margin='0 0 12px';
    var link=document.createElement('a');link.href='/privacy-policy.html';link.textContent='Privacy policy';
    link.style.cssText='color:#7cebd0;margin-right:14px';
    var actions=document.createElement('div');actions.style.cssText='display:flex;gap:8px;flex-wrap:wrap;margin-top:12px';
    function btn(label,fn,primary){var x=document.createElement('button');x.type='button';x.textContent=label;x.style.cssText='border:1px solid '+(primary?'#7cebd0':'#60708a')+';border-radius:8px;padding:9px 13px;background:'+(primary?'#7cebd0':'#1b2b45')+';color:'+(primary?'#09202a':'#f1f5fb')+';font:600 13px system-ui;cursor:pointer';x.addEventListener('click',fn);return x;}
    actions.append(btn('Accept analytics & ads',function(){save('all');},true));
    actions.append(btn('Analytics only',function(){save('analytics');},false));
    actions.append(btn('Reject optional',function(){save('rejected');},false));
    box.append(p,link,actions);document.body.appendChild(box);
  }
  var choice=null;try{choice=localStorage.getItem(KEY);}catch(e){}
  if(choice==='all')activate(true);
  else if(choice==='analytics')activate(false);
  if(choice==='all'||choice==='analytics'||choice==='rejected')showSettings();
  else showBanner();
})();