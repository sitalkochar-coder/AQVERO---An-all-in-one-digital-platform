/* AQVERO Monetag integration.
   All supplied zones are configured below. Loads are staggered on visible pages
   so the page does not inject every ad script at once. Monetag controls fill,
   eligibility, frequency caps and counted impressions. */
(() => {
  'use strict';
  if (window.__AQVERO_AD_ROTATOR__) return;
  window.__AQVERO_AD_ROTATOR__ = true;

  const TAGS = [
    // Popunders are deliberately first: attempt them immediately on every page,
    // including games and live Cricket Auction screens.
    {kind:'zone', zone:'12434210', src:'https://al5sm.com/tag.min.js', format:'popunder'},
    {kind:'zone', zone:'12433383', src:'https://al5sm.com/tag.min.js', format:'popunder'},

    // Remaining supplied formats and multitag zones.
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

  // No AQVERO-imposed start delay or cross-visit rotation/cooldown.
  const GAP_BETWEEN_TAGS = 12000;
  let cursor = 0;
  let timer = null;
  let started = false;

  function inject(tag) {
    const s = document.createElement('script');
    if (tag.kind === 'multitag') {
      s.src = 'https://quge5.com/88/tag.min.js';
      s.dataset.zone = tag.zone;
    } else {
      s.src = tag.src;
      if (tag.zone) s.dataset.zone = tag.zone;
    }
    s.async = true;
    s.setAttribute('data-cfasync', 'false');
    s.dataset.aqveroZone = tag.zone || tag.format || 'direct';
    (document.head || document.documentElement).appendChild(s);
  }

  function runNext() {
    if (document.visibilityState !== 'visible' || cursor >= TAGS.length) return;
    const tag = TAGS[cursor++];
    inject(tag);
    try { localStorage.setItem(KEY, String(cursor % TAGS.length)); } catch (_) {}
    if (cursor < TAGS.length) timer = window.setTimeout(runNext, GAP_BETWEEN_TAGS);
  }

  function begin() {
    if (started) return;
    if (document.visibilityState !== 'visible') {
      document.addEventListener('visibilitychange', onVisible);
      return;
    }
    started = true;
    runNext();
  }
  function onVisible() {
    if (document.visibilityState !== 'visible') return;
    document.removeEventListener('visibilitychange', onVisible);
    if (!started) begin();
    else if (timer === null && cursor < TAGS.length) runNext();
  }

  // Start as soon as the document is ready; never wait for a session timer.\n  if (document.readyState === 'loading') {\n    document.addEventListener('DOMContentLoaded', begin, {once:true});\n  } else {\n    begin();\n  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' && timer !== null) {
      window.clearTimeout(timer);
      timer = null;
    } else if (document.visibilityState === 'visible' && started && timer === null && cursor < TAGS.length) {
      timer = window.setTimeout(() => { timer = null; runNext(); }, 1000);
    }
  });

  // Optional, clearly labelled direct-link placement after a tool output.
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
