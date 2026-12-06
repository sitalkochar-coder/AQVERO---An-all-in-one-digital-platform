/* AQVERO ad policy: no automatic redirects, popunders, push prompts or
   surprise ad-network scripts. A clearly labelled optional sponsor link may
   appear after a successful tool output. */
(() => {
  'use strict';
  const directUrl = 'https://uplcm.com/4/12434201';

  function outputReady(detail = {}) {
    const target = detail.container;
    if (!(target instanceof Element)) return false;
    if (target.querySelector(':scope > [data-aqvero-sponsored]')) return false;

    const box = document.createElement('aside');
    box.dataset.aqveroSponsored = 'true';
    box.style.cssText = 'margin:14px 0;padding:13px 15px;border:1px solid #354461;border-radius:12px;background:#111b30;color:#aab5ca;font:13px/1.5 system-ui,sans-serif';
    const label = document.createElement('strong');
    label.textContent = 'Sponsored';
    const link = document.createElement('a');
    link.href = directUrl;
    link.target = '_blank';
    link.rel = 'sponsored noopener noreferrer';
    link.textContent = ' Explore this optional offer ↗';
    link.style.cssText = 'color:#b5a8ff;font-weight:700';
    const note = document.createElement('div');
    note.textContent = 'Optional. Your result and download remain available.';
    box.append(label, link, note);
    target.append(box);
    return true;
  }

  window.AQVEROAds = window.AQVEROAds || {};
  window.AQVEROAds.outputReady = outputReady;
  window.addEventListener('aqvero:output-ready', event => {
    outputReady(event.detail || {});
  });
})();