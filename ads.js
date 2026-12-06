/* AQVERO Monetag integration.
   Supplied zones are attempted in sequence on visible pages.
   Monetag controls eligibility, fill, frequency caps and counted impressions. */
(() => {
  'use strict';
  if (window.__AQVERO_AD_ROTATOR__) return;
  window.__AQVERO_AD_ROTATOR__ = true;

  const TAGS = [
    // Popunders first: attempt on every page, including games and live auctions.
    {kind:'zone', zone:'12434210', src:'https://al5sm.com/tag.min.js', format:'popunder'},
    {kind:'zone', zone:'12433383', src:'https://al5sm.com/tag.min.js', format:'popunder'},

    // Other supplied formats and multitag zones.
    {kind:'zone', zone:'12434207', src:'https://nap5k.com/tag.min.js', format:'well-to-do'},
    {kind:'url', src:'https://5gvci.com/act/files/tag.min.js?z=12434214', format:'push'},
    {kind:'zone', zone:'12434203', src:'https://n6wxm.com/vignette.min.js', format:'vignette'},
    {kind:'zone', zone:'12436658', src:'https://al5sm.com/tag.min.js', format:'unconfirmed'},
    {kind:'multitag', zone:'321347'},
    {kind:'multitag', zone:'321342'},
    {kind:'multitag', zone:'12433385'},
    {kind:'multitag', zone:'12433386'},
    {kind:'multitag', zone:'12433387'},
    {kind:'multitag', zone:'12433388'},
    {kind:'multitag', zone:'12433472'},
    {kind:'multitag', zone:'12433473'},
    {kind:'multitag', zone:'12433474'},
    {kind:'multitag', zone:'12433475'}
  ];

  // No AQVERO-imposed session delay or cross-visit cooldown.
  const GAP_BETWEEN_TAGS = 12000;
  let cursor = 0;
  let timer = null;
  let started = false;

  function inject(tag) {
    const script = document.createElement('script');
    if (tag.kind === 'multitag') {
      script.src = 'https://quge5.com/88/tag.min.js';
      script.dataset.zone = tag.zone;
    } else {
      script.src = tag.src;
      if (tag.zone) script.dataset.zone = tag.zone;
    }
    script.async = true;
    script.setAttribute('data-cfasync', 'false');
    script.dataset.aqveroZone = tag.zone || tag.format || 'direct';
    (document.head || document.documentElement).appendChild(script);
  }

  function scheduleNext(delay) {
    if (timer !== null || cursor >= TAGS.length) return;
    timer = window.setTimeout(() => {
      timer = null;
      runNext();
    }, delay);
  }

  function runNext() {
    if (document.visibilityState !== 'visible' || cursor >= TAGS.length) return;
    inject(TAGS[cursor]);
    cursor += 1;
    if (cursor < TAGS.length) scheduleNext(GAP_BETWEEN_TAGS);
  }

  function onVisibilityChange() {
    if (document.visibilityState !== 'visible') {
      if (timer !== null) {
        window.clearTimeout(timer);
        timer = null;
      }
      return;
    }
    if (started && cursor < TAGS.length) scheduleNext(1000);
  }

  function begin() {
    if (started) return;
    started = true;
    if (document.visibilityState === 'visible') runNext();
    document.addEventListener('visibilitychange', onVisibilityChange);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', begin, {once:true});
  } else {
    begin();
  }

  // Optional, clearly labelled direct-link placement after a tool output.
  window.AQVEROAds = window.AQVEROAds || {};
  window.AQVEROAds.outputReady = function(detail = {}) {
    const target = detail.container;
    if (!(target instanceof Element) || target.querySelector(':scope > [data-aqvero-sponsored]')) return false;
    const box = document.createElement('aside');
    box.dataset.aqveroSponsored = 'true';
    box.style.cssText = 'margin:14px 0;padding:13px 15px;border:1px solid #354461;border-radius:12px;background:#111b30;color:#aab5ca;font:13px/1.5 system-ui,sans-serif';
    const label = document.createElement('strong');
    label.textContent = 'Sponsored';
    const link = document.createElement('a');
    link.href = 'https://uplcm.com/4/12434201';
    link.target = '_blank';
    link.rel = 'sponsored noopener noreferrer';
    link.textContent = ' Explore this optional offer ↗';
    link.style.cssText = 'color:#b5a8ff;font-weight:700';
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
