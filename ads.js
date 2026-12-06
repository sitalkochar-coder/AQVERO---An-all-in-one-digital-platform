/* AQVERO advertising controls.
   Intrusive auto-loading popunders, push redirects and unverified zones are
   intentionally not started site-wide. Tool pages may request a labelled
   sponsored offer after their result is ready; core results remain usable. */
(() => {
  'use strict';
  if (window.__AQVERO_ADS__) return;
  window.__AQVERO_ADS__ = true;

  window.AQVEROAds = window.AQVEROAds || {};

  window.AQVEROAds.outputReady = function(detail = {}) {
    const target = detail.container;
    if (!(target instanceof Element) || target.querySelector(':scope > [data-aqvero-sponsored]')) return false;

    const box = document.createElement('aside');
    box.dataset.aqveroSponsored = 'true';
    box.setAttribute('aria-label', 'Sponsored offer');
    box.style.cssText = 'box-sizing:border-box;max-width:100%;margin:16px 0;padding:12px 14px;border:1px solid #354461;border-radius:12px;background:#111b30;color:#aab5ca;font:13px/1.5 system-ui,sans-serif';
    const label = document.createElement('strong');
    label.textContent = 'Sponsored';
    const link = document.createElement('a');
    link.href = 'https://uplcm.com/4/12434201';
    link.target = '_blank';
    link.rel = 'sponsored noopener noreferrer';
    link.textContent = ' Explore this optional offer ↗';
    link.style.cssText = 'color:#b5a8ff;font-weight:700;text-decoration:underline';
    const note = document.createElement('div');
    note.textContent = 'Optional. Your result and download remain available.';
    box.append(label, link, note);
    target.append(box);
    return true;
  };

  window.addEventListener('aqvero:output-ready', event => {
    window.AQVEROAds.outputReady(event.detail || {});
  });
})();
