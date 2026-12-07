/* AQVERO Monetag integration.
   First ad attempt is delayed 45 seconds from the first page in this tab session.
   Popunder placements restored; direct-link redirects remain disabled.
   MultiTag IDs 321347 and 321342 represent the dashboard's eight MULTI sub-zones. */
(() => {
  'use strict';
  if (window.__AQVERO_AD_ROTATOR__) return;
  window.__AQVERO_AD_ROTATOR__ = true;

  const FIRST_AD_DELAY = 45000;
  const GAP_BETWEEN_TAGS = 15000;
  const REVIVE_AD_HOLD = 30000;
  let sessionStartedAt = Date.now();
  try {
    const saved = Number(sessionStorage.getItem('aqveroAdSessionStartedAt'));
    if (saved > 0 && saved <= Date.now()) sessionStartedAt = saved;
    else sessionStorage.setItem('aqveroAdSessionStartedAt', String(sessionStartedAt));
  } catch (_) {}

  let cursor = 0;
  let timer = null;
  let reviveInProgress = false;
  const pushNotifications = { zone: '12434214', src: 'https://5gvci.com/act/files/tag.min.js?z=12434214', format: 'push' };

  const queue = [
    { zone: '12434210', src: 'https://al5sm.com/tag.min.js', format: 'popunder' },
    { zone: '12433383', src: 'https://al5sm.com/tag.min.js', format: 'popunder' },
    { zone: '321347', src: 'https://quge5.com/88/tag.min.js', format: 'multitag' },
    { zone: '321342', src: 'https://quge5.com/88/tag.min.js', format: 'multitag' },
    { zone: '12434207', src: 'https://nap5k.com/tag.min.js', format: 'inpage' },
    pushNotifications,
    { zone: '12434203', src: 'https://n6wxm.com/vignette.min.js', format: 'vignette' }
  ];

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

  function runNext() {
    if (document.visibilityState !== 'visible' || cursor >= queue.length) return;
    const tag = queue[cursor++];
    // Every configured format is eligible site-wide.
    inject(tag);
    if (cursor < queue.length) {
      timer = window.setTimeout(() => { timer = null; runNext(); }, GAP_BETWEEN_TAGS);
    }
  }

  function startAds() {
    const remaining = FIRST_AD_DELAY - (Date.now() - sessionStartedAt);
    if (remaining > 0) {
      window.setTimeout(startAds, remaining);
      return;
    }
    if (document.visibilityState === 'visible') {
      runNext();
    }
  }


  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') {
      if (timer !== null) { clearTimeout(timer); timer = null; }
      return;
    }
    if (Date.now() - sessionStartedAt >= FIRST_AD_DELAY && cursor < queue.length && timer === null) {
      timer = window.setTimeout(() => { timer = null; runNext(); }, 500);
    }
  });

  window.AQVEROAds = window.AQVEROAds || {};
  // Vignette is requested only after an explicit Revive choice. Monetag does not
  // expose a confirmed rewarded-view callback through this generic tag, so this
  // is an ad-break delay, not proof that an ad was viewed.
  window.AQVEROAds.showReviveAd = function(onComplete) {
    if (reviveInProgress) return false;
    reviveInProgress = true;
    const remaining = Math.max(0, FIRST_AD_DELAY - (Date.now() - sessionStartedAt));
    window.setTimeout(() => {
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        reviveInProgress = false;
        if (typeof onComplete === 'function') onComplete();
      };
      const ad = inject({ zone: '12434203', src: 'https://n6wxm.com/vignette.min.js', format: 'vignette' });
      ad.addEventListener('error', finish, { once: true });
      window.setTimeout(finish, REVIVE_AD_HOLD);
    }, remaining);
    return true;
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startAds, { once: true });
  else startAds();
})();
