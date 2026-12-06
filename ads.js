/* AQVERO Monetag tags.
   Load the confirmed Multitag and Popunder once per page after 45 seconds.
   Monetag controls actual delivery, formats, eligibility and frequency caps.
   Script requests do not guarantee visible ads or counted impressions. */
(() => {
  'use strict';
  if (window.__AQVERO_AD_TAGS_LOADED__) return;
  window.__AQVERO_AD_TAGS_LOADED__ = true;

  const loadTag = (src, zone) => {
    const script = document.createElement('script');
    script.src = src;
    if (zone) script.dataset.zone = zone;
    script.async = true;
    script.setAttribute('data-cfasync', 'false');
    (document.head || document.documentElement).appendChild(script);
  };

  const start = () => {
    if (document.visibilityState !== 'visible') {
      document.addEventListener('visibilitychange', function onVisible() {
        if (document.visibilityState !== 'visible') return;
        document.removeEventListener('visibilitychange', onVisible);
        loadConfirmedTags();
      });
      return;
    }
    loadConfirmedTags();
  };

  let loaded = false;
  function loadConfirmedTags() {
    if (loaded) return;
    loaded = true;
    // User-provided Multitag (multi-format inventory).
    loadTag('https://quge5.com/88/tag.min.js', '321347');
    // User-provided Popunder zone. Network frequency/eligibility rules apply.
    loadTag('https://al5sm.com/tag.min.js', '12434210');
  }

  window.setTimeout(start, 45000);

  // Optional direct-link sponsorship after a successful tool output.
  window.AQVEROAds = window.AQVEROAds || {};
  window.AQVEROAds.outputReady = function(detail = {}) {
    const target = detail.container;
    if (!(target instanceof Element) || target.querySelector(':scope > [data-aqvero-sponsored]')) return false;
    const box = document.createElement('aside');
    box.dataset.aqveroSponsored = 'true';
    box.style.cssText = 'margin:14px 0;padding:13px 15px;border:1px solid #354461;border-radius:12px;background:#111b30;color:#aab5ca;font:13px/1.5 system-ui,sans-serif';
    const label = document.createElement('strong'); label.textContent = 'Sponsored';
    const link = document.createElement('a'); link.href = 'https://uplcm.com/4/12434201'; link.target = '_blank'; link.rel = 'sponsored noopener noreferrer'; link.textContent = ' Explore this optional offer ↗'; link.style.cssText = 'color:#b5a8ff;font-weight:700';
    const note = document.createElement('div'); note.textContent = 'Optional. Your result and download remain available.';
    box.append(label, link, note); target.append(box); return true;
  };
  window.addEventListener('aqvero:output-ready', e => window.AQVEROAds.outputReady(e.detail || {}));
})();
