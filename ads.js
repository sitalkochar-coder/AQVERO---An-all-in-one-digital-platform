/* AQVERO advertising.
   Ad-free first 60 seconds. Responsive Adsterra banners and Monetag in-page ads
   rotate on eligible pages; active tools, games and Cricket Auction are excluded.
   Adsterra inventory content filtering is managed by the publisher. */
(() => {
  'use strict';
  if (window.__AQVERO_AD_ROTATOR__) return;
  window.__AQVERO_AD_ROTATOR__ = true;

  const FIRST_AD_DELAY = 60000;
  const MIN_AD_INTERVAL = 5 * 60 * 1000;
  const LAST_AD_KEY = 'aqveroLastAdTriggerAt';
  const NEXT_FORMAT_KEY = 'aqveroNextAdFormat';
  const ACTIVE_GAMES_KEY = 'aqveroActiveGameTabs';
  const MONETAG_INPAGE = {
    zone: '12434207',
    src: 'https://nap5k.com/tag.min.js'
  };

  const ADSTERRA_ZONES = [
    { key: 'd335fc5653209baceabf8d4c76e3ce90', width: 320, height: 50, min: 0, max: 479 },
    { key: '04d7b9dfdc51124238141a86badbaaec', width: 300, height: 250, min: 480, max: 767 },
    { key: '1722073f978f39256815b5a44b91396f', width: 468, height: 60, min: 768, max: 1023 },
    { key: '376291e8f7e7232ef2429bfce5a35771', width: 728, height: 90, min: 1024, max: 1199 },
    { key: '23cfb23c971687252aeecfc83331ade7', width: 160, height: 300, min: 1200, max: 1439 },
    { key: 'bdba3209a52412d23573c87ccb0a767d', width: 160, height: 600, min: 1440, max: Infinity }
  ];

  let sessionStartedAt = Date.now();
  try {
    const saved = Number(sessionStorage.getItem('aqveroAdSessionStartedAt'));
    if (saved > 0 && saved <= Date.now()) sessionStartedAt = saved;
    else sessionStorage.setItem('aqveroAdSessionStartedAt', String(sessionStartedAt));
  } catch (_) {}

  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  const postGamePage = /^\/games\/cricket-auction\/results\/?$/.test(path);
  const gamePage = /^\/games\/(play|minesweeper)\/?$/.test(path);
  const auctionActivePage = /^\/games\/cricket-auction\/(auction|lobby|multiplayer)\/?$/.test(path);
  const eligiblePage =
    path === '/' ||
    path === '/tools' ||
    path === '/tools/' ||
    path === '/games' ||
    path === '/games/' ||
    /^\/(about|faq|contact|privacy-policy|terms|whats-new)(\.html)?$/.test(path) ||
    postGamePage ||
    gamePage ||
    path === '/tools/business-suite';

  function runAdBlockNotice() {
    const dismissedKey = 'aqveroAdBlockNoticeDismissedUntil';
    try {
      if (Number(localStorage.getItem(dismissedKey) || 0) > Date.now()) return;
    } catch (_) {}
    const bait = document.createElement('div');
    bait.className = 'ads ad adsbox ad-banner';
    bait.setAttribute('aria-hidden', 'true');
    bait.style.cssText = 'position:absolute!important;left:-10000px!important;top:-10000px!important;width:10px!important;height:10px!important;pointer-events:none!important;';
    (document.body || document.documentElement).appendChild(bait);
    window.setTimeout(() => {
      const blocked = bait.offsetHeight === 0 || bait.offsetWidth === 0 ||
        window.getComputedStyle(bait).display === 'none' ||
        window.getComputedStyle(bait).visibility === 'hidden';
      bait.remove();
      if (!blocked || document.getElementById('aqvero-adblock-notice')) return;
      const notice = document.createElement('aside');
      notice.id = 'aqvero-adblock-notice';
      notice.setAttribute('role', 'status');
      notice.setAttribute('aria-live', 'polite');
      notice.innerHTML = '<span><strong>Enjoying AQVERO?</strong> Ads help keep the platform free. If you are comfortable, consider allowing ads on AQVERO. All tools remain available either way.</span><button type="button" aria-label="Dismiss ad-block notice">Dismiss</button>';
      notice.style.cssText = 'position:fixed;z-index:2147483000;left:12px;right:12px;bottom:12px;max-width:620px;margin:0 auto;display:flex;align-items:center;gap:14px;justify-content:space-between;padding:13px 15px;background:#111c30;color:#f4f7ff;border:1px solid #52617a;border-radius:13px;box-shadow:0 8px 30px rgba(0,0,0,.28);font:13px/1.45 system-ui,sans-serif;';
      const button = notice.querySelector('button');
      button.style.cssText = 'flex:0 0 auto;border:1px solid #71809a;border-radius:8px;background:transparent;color:inherit;padding:7px 10px;font:inherit;cursor:pointer;';
      button.addEventListener('click', () => {
        try { localStorage.setItem(dismissedKey, String(Date.now() + 7 * 24 * 60 * 60 * 1000)); } catch (_) {}
        notice.remove();
      });
      document.body.appendChild(notice);
    }, 350);
  }
  function startAdBlockNotice() {
    if (document.body) runAdBlockNotice();
    else document.addEventListener('DOMContentLoaded', runAdBlockNotice, { once: true });
  }
  if (!gamePage && !auctionActivePage) startAdBlockNotice();

  let gameTabId = null;
  let gameHeartbeat = null;
  function readActiveGameTabs() {
    try {
      const raw = JSON.parse(localStorage.getItem(ACTIVE_GAMES_KEY) || '{}');
      const now = Date.now();
      const clean = {};
      Object.keys(raw).forEach(id => { if (Number(raw[id]) > now - 45000) clean[id] = Number(raw[id]); });
      return clean;
    } catch (_) { return {}; }
  }
  function writeActiveGameTabs(tabs) {
    try { localStorage.setItem(ACTIVE_GAMES_KEY, JSON.stringify(tabs)); } catch (_) {}
  }
  function markGameActive() {
    if (!gameTabId) gameTabId = 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2);
    const tabs = readActiveGameTabs();
    tabs[gameTabId] = Date.now();
    writeActiveGameTabs(tabs);
    if (!gameHeartbeat) gameHeartbeat = window.setInterval(() => {
      const current = readActiveGameTabs();
      current[gameTabId] = Date.now();
      writeActiveGameTabs(current);
    }, 15000);
  }
  function markGameEnded() {
    if (gameTabId) {
      const tabs = readActiveGameTabs();
      delete tabs[gameTabId];
      writeActiveGameTabs(tabs);
      gameTabId = null;
    }
    if (gameHeartbeat) { clearInterval(gameHeartbeat); gameHeartbeat = null; }
    scheduleAds();
  }
  function anyGameActive() { return Object.keys(readActiveGameTabs()).length > 0; }

  if (gamePage || auctionActivePage) {
    markGameActive();
    window.addEventListener('pagehide', () => {
      if (!gameTabId) return;
      const tabs = readActiveGameTabs();
      delete tabs[gameTabId];
      writeActiveGameTabs(tabs);
      if (gameHeartbeat) clearInterval(gameHeartbeat);
    }, { once: true });
    window.addEventListener('aqvero:game-start', markGameActive);
    window.addEventListener('aqvero:game-ended', markGameEnded);
  }
  if (!eligiblePage) return;

  let monetagLoaded = false;
  let adsterraLoaded = false;
  let monetagTimer = null;

  function injectMonetagInpage() {
    if (monetagLoaded || document.visibilityState !== 'visible') return;
    monetagLoaded = true;
    const script = document.createElement('script');
    script.src = MONETAG_INPAGE.src;
    script.dataset.zone = MONETAG_INPAGE.zone;
    script.dataset.aqveroZone = MONETAG_INPAGE.zone;
    script.async = true;
    script.setAttribute('data-cfasync', 'false');
    (document.head || document.documentElement).appendChild(script);
  }
  function selectedZone() {
    const width = Math.max(document.documentElement.clientWidth || 0, window.innerWidth || 0);
    return ADSTERRA_ZONES.find(zone => width >= zone.min && width <= zone.max) || null;
  }
  function createAdsterraSlot(retryAttempt = 0) {
    if (adsterraLoaded || document.visibilityState !== 'visible') return;
    const zone = selectedZone();
    if (!zone) return;
    adsterraLoaded = true;
    const section = document.createElement('section');
    section.className = 'aqvero-ad-slot';
    section.setAttribute('aria-label', 'Advertisement');
    section.innerHTML = '<p class="aqvero-ad-label">Advertisement</p>';
    const frame = document.createElement('div');
    frame.className = 'aqvero-ad-frame';
    frame.style.width = Math.min(zone.width, document.documentElement.clientWidth || zone.width) + 'px';
    frame.style.maxWidth = '100%';
    frame.style.minHeight = zone.height + 'px';
    section.appendChild(frame);
    document.body.appendChild(section);
    document.body.classList.add('aqvero-has-bottom-ad');
    if (!document.getElementById('aqvero-bottom-ad-style')) {
      const style = document.createElement('style');
      style.id = 'aqvero-bottom-ad-style';
      style.textContent = '.aqvero-ad-slot{position:fixed;z-index:2147482000;left:0;right:0;bottom:0;display:flex;flex-direction:column;align-items:center;justify-content:center;box-sizing:border-box;width:100%;max-width:100%;overflow:hidden;margin:0 auto;padding:5px 8px calc(5px + env(safe-area-inset-bottom,0px));background:rgba(8,14,29,.96);border-top:1px solid rgba(130,145,170,.3);box-shadow:0 -5px 22px rgba(0,0,0,.24)}.aqvero-ad-label{margin:0 0 3px;color:#aab6ca;font:9px/1.2 system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase}.aqvero-ad-frame{display:flex;align-items:center;justify-content:center;max-width:100%;overflow:hidden}.aqvero-has-bottom-ad{padding-bottom:calc(' + (zone.height + 30) + 'px + env(safe-area-inset-bottom,0px))!important}';
      document.head.appendChild(style);
    }
    window.atOptions = { key: zone.key, format: 'iframe', height: zone.height, width: zone.width, params: {} };
    const script = document.createElement('script');
    script.src = 'https://bauval.org/22/' + zone.key;
    script.async = true;
    script.setAttribute('data-cfasync', 'false');
    script.onerror = () => {
      script.remove();
      section.remove();
      document.body.classList.remove('aqvero-has-bottom-ad');
      adsterraLoaded = false;
      // Retry this same ad slot only; it does not create a new ad opportunity
      // or reset the five-minute frequency limit.
      if (retryAttempt < 2 && document.visibilityState === 'visible') {
        window.setTimeout(() => createAdsterraSlot(retryAttempt + 1), 30000);
      }
    };
    frame.appendChild(script);
  }
  function scheduleAds() {
    const elapsed = Date.now() - sessionStartedAt;
    if (elapsed < FIRST_AD_DELAY) {
      monetagTimer = window.setTimeout(scheduleAds, FIRST_AD_DELAY - elapsed);
      return;
    }
    if (document.visibilityState !== 'visible' || anyGameActive()) return;
    let lastAdAt = 0;
    try { lastAdAt = Number(localStorage.getItem(LAST_AD_KEY) || 0); } catch (_) {}
    const remaining = MIN_AD_INTERVAL - (Date.now() - lastAdAt);
    if (remaining > 0) {
      if (monetagTimer) clearTimeout(monetagTimer);
      monetagTimer = window.setTimeout(scheduleAds, remaining);
      return;
    }
    if (adsterraLoaded || monetagLoaded) return;
    let next = 'adsterra';
    try { next = localStorage.getItem(NEXT_FORMAT_KEY) || 'adsterra'; } catch (_) {}
    try {
      localStorage.setItem(LAST_AD_KEY, String(Date.now()));
      localStorage.setItem(NEXT_FORMAT_KEY, next === 'adsterra' ? 'monetag' : 'adsterra');
    } catch (_) {}
    if (next === 'monetag') injectMonetagInpage();
    else createAdsterraSlot();
  }
  window.addEventListener('aqvero:game-ended', markGameEnded);
  window.addEventListener('storage', event => { if (event.key === ACTIVE_GAMES_KEY && !anyGameActive()) scheduleAds(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      if (monetagTimer !== null) { clearTimeout(monetagTimer); monetagTimer = null; }
      return;
    }
    scheduleAds();
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scheduleAds, { once: true });
  else scheduleAds();
})();
