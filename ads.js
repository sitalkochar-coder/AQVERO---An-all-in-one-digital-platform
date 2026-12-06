/* AQVERO Monetag orchestration.
   Ordinary page ads wait 60 seconds. Output-triggered placements are an
   intentional exception and use a five-minute session-wide cooldown.
   Multitag zones are rotated, never stacked on the same event. */
(() => {
  'use strict';
  const safeGet = key => { try { return sessionStorage.getItem(key); } catch (_) { return null; } };
  const safeSet = (key, value) => { try { sessionStorage.setItem(key, value); } catch (_) {} };
  const started = Number(safeGet('aq_ads_session_started')) || Date.now();
  safeSet('aq_ads_session_started', String(started));
  const MULTITAGS = ['321347', '321342'];
  const directUrl = 'https://uplcm.com/4/12434201';
  const safePaths = new Set(['/games/index.html','/games','/games/','/games/play/']);
  const path = location.pathname;

  function inject(url, zone, attribute='zone') {
    const s = document.createElement('script');
    if (zone) s.dataset[attribute] = zone;
    s.src = url; s.async = true; s.setAttribute('data-cfasync','false');
    (document.body || document.documentElement).appendChild(s);
  }
  function loadMultitag() {
    const last = Number(safeGet('aq_ads_last_multitag') || 0);
    if (Date.now() - last < 5 * 60 * 1000) return false;
    const next = Number(safeGet('aq_ads_multitag_next') || 0) % MULTITAGS.length;
    const zone = MULTITAGS[next];
    safeSet('aq_ads_multitag_next', String((next + 1) % MULTITAGS.length));
    safeSet('aq_ads_last_multitag', String(Date.now()));
    inject('https://quge5.com/88/tag.min.js', zone, 'zone');
    return true;
  }

  // A successful output is an explicit exception to the first-minute delay.
  // Multitags are alternated so two all-format scripts never compete at once.
  function outputReady(detail={}) {
    // Explicit output event: exempt from the 60-second delay, but still
    // subject to the shared five-minute Multitag cooldown.
    const loaded = loadMultitag();
    const target = detail.container;
    if (target instanceof Element && !target.querySelector(':scope > [data-aqvero-sponsored]')) {
      const box = document.createElement('aside');
      box.dataset.aqveroSponsored = 'true';
      box.style.cssText = 'margin:14px 0;padding:13px 15px;border:1px solid #354461;border-radius:12px;background:#111b30;color:#aab5ca;font:13px/1.5 system-ui,sans-serif';
      const label = document.createElement('strong'); label.textContent = 'Sponsored';
      const link = document.createElement('a'); link.href = directUrl; link.target = '_blank';
      link.rel = 'sponsored noopener noreferrer'; link.textContent = ' Explore this optional offer ↗';
      link.style.cssText = 'color:#b5a8ff;font-weight:700';
      const note = document.createElement('div'); note.textContent = 'Optional. Your generated file and download remain available.';
      box.append(label, link, note); target.append(box);
    }
    return loaded;
  }
  window.AQVEROAds = window.AQVEROAds || {};
  window.AQVEROAds.outputReady = outputReady;
  window.addEventListener('aqvero:output-ready', e => outputReady(e.detail || {}));

  // Games directory may load a single multitag after the normal delay.
  // Active solo and multiplayer game screens are deliberately excluded.
  if (safePaths.has(path) && document.visibilityState !== 'hidden') {
    const wait = Math.max(0, 60000 - (Date.now() - started));
    window.setTimeout(() => {
      if (document.visibilityState === 'visible') loadMultitag();
    }, wait);
  }
})();
