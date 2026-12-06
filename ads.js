/* AQVERO controlled Monetag placements.
   Delayed until 60 seconds into the tab session. No homepage, account,
   auction, finance, upload, download, or active-game pages are included. */
(() => {
  'use strict';
  const path = location.pathname.replace(/\/+$/, '') || '/';
  const bannerPages = new Set([
    '/tools/age-calculator/index.html',
    '/tools/qr-generator/index.html',
    '/tools/word-counter/index.html',
    '/tools/unit-converter/index.html',
    '/games/index.html'
  ]);
  const disruptiveZones = {
    '/about.html': { kind: 'popunder', zone: '12434210' },
    '/affiliate-disclosure.html': { kind: 'popunder', zone: '12433383' },
    '/terms.html': { kind: 'push', zone: '12434214' },
    '/privacy-policy.html': { kind: 'vignette', zone: '12434203' }
  };
  if (!bannerPages.has(path) && !disruptiveZones[path]) return;

  const safeGet = (key) => { try { return sessionStorage.getItem(key); } catch (_) { return null; } };
  const safeSet = (key, value) => { try { sessionStorage.setItem(key, value); } catch (_) {} };
  let started = Number(safeGet('aq_ads_session_started'));
  if (!started) {
    started = Date.now();
    safeSet('aq_ads_session_started', String(started));
  }

  function inject(src, zone, dataAttribute) {
    const script = document.createElement('script');
    if (zone) script.dataset[dataAttribute || 'zone'] = zone;
    script.src = src;
    script.async = true;
    script.setAttribute('data-cfasync', 'false');
    (document.body || document.documentElement).appendChild(script);
  }

  let ran = false;
  function run() {
    if (ran || document.visibilityState === 'hidden') return;
    ran = true;
    if (bannerPages.has(path)) {
      const lastBanner = Number(safeGet('aq_ads_last_banner') || 0);
      if (Date.now() - lastBanner >= 5 * 60 * 1000) {
        safeSet('aq_ads_last_banner', String(Date.now()));
        inject('https://nap5k.com/tag.min.js', '12434207');
      }
    }

    const placement = disruptiveZones[path];
    if (!placement) return;
    const last = Number(safeGet('aq_ads_last_disruptive') || 0);
    if (Date.now() - last < 5 * 60 * 1000) return;
    safeSet('aq_ads_last_disruptive', String(Date.now()));

    if (placement.kind === 'popunder') {
      inject('https://al5sm.com/tag.min.js', placement.zone);
    } else if (placement.kind === 'push') {
      inject('https://5gvci.com/act/files/tag.min.js?z=' + placement.zone);
    } else if (placement.kind === 'vignette') {
      inject('https://n6wxm.com/vignette.min.js', placement.zone);
    }
  }

  const wait = Math.max(0, 60 * 1000 - (Date.now() - started));
  window.setTimeout(() => {
    if (document.visibilityState === 'hidden') {
      const onVisible = () => {
        if (document.visibilityState === 'visible') {
          document.removeEventListener('visibilitychange', onVisible);
          run();
        }
      };
      document.addEventListener('visibilitychange', onVisible);
    } else {
      run();
    }
  }, wait);
})();
