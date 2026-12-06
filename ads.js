/* AQVERO Monetag advertising.
   All ad loading is held for the first 45 seconds of each page session.
   Popunder zones are attempted site-wide; remaining supplied zones follow
   gradually. The vignette zone is reserved for the game revive ad break. */
(() => {
  'use strict';
  if (window.__AQVERO_AD_ROTATOR__) return;
  window.__AQVERO_AD_ROTATOR__ = true;

  const FIRST_AD_DELAY = 45000;
  const GAP_BETWEEN_TAGS = 12000;
  const REVIVE_AD_HOLD = 30000;
  const TAGS = [
    {zone:'12434210', src:'https://al5sm.com/tag.min.js', format:'popunder'},
    {zone:'12433383', src:'https://al5sm.com/tag.min.js', format:'popunder'},
    {zone:'12434207', src:'https://nap5k.com/tag.min.js', format:'display'},
    {zone:'321347', src:'https://quge5.com/88/tag.min.js', format:'multitag'},
    {zone:'321342', src:'https://quge5.com/88/tag.min.js', format:'multitag'},
    {zone:'12433385', src:'https://quge5.com/88/tag.min.js', format:'multitag'},
    {zone:'12433386', src:'https://quge5.com/88/tag.min.js', format:'multitag'},
    {zone:'12433387', src:'https://quge5.com/88/tag.min.js', format:'multitag'},
    {zone:'12433388', src:'https://quge5.com/88/tag.min.js', format:'multitag'},
    {zone:'12433472', src:'https://quge5.com/88/tag.min.js', format:'multitag'},
    {zone:'12433473', src:'https://quge5.com/88/tag.min.js', format:'multitag'},
    {zone:'12433474', src:'https://quge5.com/88/tag.min.js', format:'multitag'},
    {zone:'12433475', src:'https://quge5.com/88/tag.min.js', format:'multitag'}
  ];

  let pageStartedAt = Date.now();
  try {
    const savedStart = Number(sessionStorage.getItem('aqveroAdSessionStartedAt'));
    if (savedStart > 0 && savedStart <= Date.now()) pageStartedAt = savedStart;
    else sessionStorage.setItem('aqveroAdSessionStartedAt', String(pageStartedAt));
  } catch (_) {}
  let cursor = 0;
  let nextTimer = null;
  let firstTimer = null;
  let reviveInProgress = false;

  function inject(tag) {
    const script = document.createElement('script');
    script.src = tag.src;
    script.dataset.zone = tag.zone;
    script.dataset.aqveroZone = tag.zone;
    script.async = true;
    script.setAttribute('data-cfasync', 'false');
    (document.head || document.documentElement).appendChild(script);
    return script;
  }

  function scheduleNext(delay) {
    if (nextTimer !== null || cursor >= TAGS.length) return;
    nextTimer = window.setTimeout(() => {
      nextTimer = null;
      runNext();
    }, delay);
  }

  function isSensitivePage() {
    const path = location.pathname.toLowerCase();
    return [
      '/games/cricket-auction/',
      '/tools/business-suite/',
      '/tools/business/',
      '/tools/finance/',
      '/tools/students/',
      '/tools/study-tracker/',
      '/tools/resume-builder/',
      '/tools/files/'
    ].some(prefix => path.startsWith(prefix));
  }

  function runNext() {
    if (document.visibilityState !== 'visible' || cursor >= TAGS.length) return;
    const tag = TAGS[cursor++];
    // Popunders are explicitly enabled site-wide. Other ad formats stay off
    // critical finance, business-record, study, file and live-auction screens.
    if (!isSensitivePage() || tag.format === 'popunder') inject(tag);
    if (cursor < TAGS.length) scheduleNext(GAP_BETWEEN_TAGS);
  }

  let adSenseStarted = false;
  function injectAdSense() {
    if (adSenseStarted || document.body?.dataset.aqveroAdsense !== 'true') return;
    adSenseStarted = true;
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-3689176550968742';
    script.crossOrigin = 'anonymous';
    script.dataset.aqveroAdSense = 'true';
    (document.head || document.documentElement).appendChild(script);
  }

  function startAds() {
    if (Date.now() - pageStartedAt < FIRST_AD_DELAY) {
      firstTimer = window.setTimeout(startAds, FIRST_AD_DELAY - (Date.now() - pageStartedAt));
      return;
    }
    firstTimer = null;
    injectAdSense();
    if (document.visibilityState === 'visible') runNext();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') {
      if (nextTimer !== null) {
        window.clearTimeout(nextTimer);
        nextTimer = null;
      }
      return;
    }
    if (Date.now() - pageStartedAt >= FIRST_AD_DELAY && cursor < TAGS.length) {
      scheduleNext(500);
    }
  });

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

  window.AQVEROAds.showReviveAd = function(onComplete) {
    if (reviveInProgress) return false;
    reviveInProgress = true;
    const waitForStart = Math.max(0, FIRST_AD_DELAY - (Date.now() - pageStartedAt));
    window.setTimeout(() => {
      // Monetag vignette/interstitial zone is requested only after the player
      // explicitly chooses Revive. The game resumes after the ad-break window.
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        reviveInProgress = false;
        if (typeof onComplete === 'function') onComplete();
      };
      const adScript = inject({zone:'12434203', src:'https://n6wxm.com/vignette.min.js', format:'vignette'});
      adScript.addEventListener('error', finish, {once:true});
      window.setTimeout(finish, REVIVE_AD_HOLD);
    }, waitForStart);
    return true;
  };

  window.addEventListener('aqvero:output-ready', event => {
    window.AQVEROAds.outputReady(event.detail || {});
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startAds, {once:true});
  } else {
    startAds();
  }
})();