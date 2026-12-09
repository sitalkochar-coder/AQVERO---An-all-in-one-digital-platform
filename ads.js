/* AQVERO advertising.
   Ad-free first 60 seconds. Responsive Adsterra banners and Monetag in-page ads
   rotate on eligible pages; active games/tools are excluded from timed ads, while Cricket Auction keeps a fixed banner.
   Adsterra inventory content filtering is managed by the publisher. */
(() => {
  'use strict';

  // Load the AQVERO AdSense library once wherever the shared ad manager is used.
  // Existing page-level installations are respected to prevent duplicate script tags.
  const ADSENSE_CLIENT = 'ca-pub-3689176550968742';
  const ADSENSE_SCRIPT_SELECTOR = 'script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]';
  if (!document.querySelector(ADSENSE_SCRIPT_SELECTOR)) {
    const adsenseScript = document.createElement('script');
    adsenseScript.async = true;
    adsenseScript.crossOrigin = 'anonymous';
    adsenseScript.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + ADSENSE_CLIENT;
    (document.head || document.documentElement).appendChild(adsenseScript);
  }
  if (window.__AQVERO_AD_ROTATOR__) return;
  window.__AQVERO_AD_ROTATOR__ = true;

  const FIRST_AD_DELAY = 60000;
  const MIN_AD_INTERVAL = 5 * 60 * 1000;
  const MAX_ADS_PER_WINDOW = 1;
  const ACTION_AD_DISPLAY_DURATION = 90 * 1000;
  const AD_WINDOW = 5 * 60 * 1000;
  const AD_HISTORY_KEY = 'aqveroAdOpportunityHistory';
  const NEXT_FORMAT_KEY = 'aqveroNextAdFormat';
  const NEXT_MOBILE_PLACEMENT_KEY = 'aqveroNextMobilePlacement';
  const ACTIVE_GAMES_KEY = 'aqveroActiveGameTabs';
  const MONETAG_INPAGE = {
    zone: '12434207',
    src: 'https://nap5k.com/tag.min.js'
  };

  const ADSTERRA_BOTTOM_ZONES = [
    { key: 'd335fc5653209baceabf8d4c76e3ce90', width: 320, height: 50, min: 0, max: 767 },
    { key: '1722073f978f39256815b5a44b91396f', width: 468, height: 60, min: 768, max: 1023 },
    { key: '376291e8f7e7232ef2429bfce5a35771', width: 728, height: 90, min: 1024, max: Infinity }
  ];
  const ADSTERRA_IN_CONTENT_ZONES = [
    { key: '04d7b9dfdc51124238141a86badbaaec', width: 300, height: 250, min: 0, max: 767 },
    { key: '376291e8f7e7232ef2429bfce5a35771', width: 728, height: 90, min: 768, max: Infinity }
  ];
  // Use the largest available in-content-end format on every device.
  // The 300x250 unit has the largest display area among the configured formats.
  const ADSTERRA_HOME_END_ZONES = [
    { key: '04d7b9dfdc51124238141a86badbaaec', width: 300, height: 250, min: 0, max: Infinity }
  ];

  let sessionStartedAt = Date.now();
  try {
    const saved = Number(sessionStorage.getItem('aqveroAdSessionStartedAt'));
    if (saved > 0 && saved <= Date.now()) sessionStartedAt = saved;
    else sessionStorage.setItem('aqveroAdSessionStartedAt', String(sessionStartedAt));
  } catch (_) {}

  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  const cricketAuctionPage = /^\/games\/cricket-auction(?:\/|$)/.test(path);
  const postGamePage = /^\/games\/cricket-auction\/results(?:\.html)?$/.test(path);
  const gamePage = /^\/games\/(play|minesweeper)(?:\/|\.html|$)/.test(path);
  const auctionActivePage = /^\/games\/cricket-auction\/(auction|lobby|multiplayer)(?:\/|\.html|$)/.test(path);
  const isToolDirectory = path === '/tools' || path === '/tools/';
  const isIndividualTool = /^\/tools\/[^/]+(?:\/index\.html)?$/.test(path) && !isToolDirectory;
  const isGameScreen = /^\/games\/(?!cricket-auction\/(?:auction|lobby|multiplayer))(?:[^/]+)(?:\/|$)/.test(path);
  const protectedToolPage = /^\/tools\/(?:finance|finance-master|global-money-toolkit|tax-calculator|business-suite)(?:\/|$)/.test(path);
  const eligiblePage =
    path === '/' ||
    isToolDirectory ||
    isIndividualTool ||
    isGameScreen ||
    // Auction pages get only the persistent bottom banner; timed overlays remain blocked while a game is active.
    auctionActivePage ||
    path === '/games' ||
    path === '/games/' ||
    /^\/(about|faq|contact)(?:\.html)?$/.test(path) ||
    postGamePage;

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
  if (!gamePage && !cricketAuctionPage) startAdBlockNotice();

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
    if (eligiblePage && !anyGameActive()) {
      if (!gamePage && (!isGameScreen || postGamePage) && !cricketAuctionPage &&
          !document.querySelector('.aqvero-ad-bottom')) {
        createAdsterraSlot('bottom', 0, { persistent: true });
      }
      scheduleAds();
    }
  }
  function anyGameActive() { return Object.keys(readActiveGameTabs()).length > 0; }

  // The games directory can host an embedded game, so listen globally for its lifecycle events.
  window.addEventListener('aqvero:game-start', markGameActive);
  window.addEventListener('aqvero:game-ended', markGameEnded);
  window.addEventListener('pagehide', () => {
    if (!gameTabId) return;
    const tabs = readActiveGameTabs();
    delete tabs[gameTabId];
    writeActiveGameTabs(tabs);
    if (gameHeartbeat) clearInterval(gameHeartbeat);
  }, { once: true });
  if (gamePage || auctionActivePage) markGameActive();
  if (!eligiblePage) return;

  let monetagLoaded = false;
  let adsterraLoaded = false;
  let activeAdSlot = null;
  const persistentAdSlots = [];

  // Analytics consent must always remain usable above advertising placements.
  function syncAnalyticsConsentAdPriority() {
    const consentOpen = Boolean(document.getElementById('aq-analytics-consent'));
    document.documentElement.classList.toggle('aqvero-analytics-consent-open', consentOpen);
    const consent = document.getElementById('aq-analytics-consent');
    if (consent) consent.style.zIndex = '2147483001';
    const settings = document.getElementById('aq-analytics-settings');
    if (settings) {
      settings.style.zIndex = '2147483001';
      settings.style.bottom = 'calc(var(--aqvero-bottom-ad-space, 0px) + 12px + env(safe-area-inset-bottom,0px))';
    }
  }
  const analyticsConsentObserver = new MutationObserver(syncAnalyticsConsentAdPriority);
  analyticsConsentObserver.observe(document.documentElement, { childList: true, subtree: true });
  syncAnalyticsConsentAdPriority();
  let adsterraExpiryTimer = null;
  let monetagTimer = null;
  let lastInteractiveActionAt = 0;

  window.addEventListener('aqvero:game-start', () => {
    if (activeAdSlot) activeAdSlot.remove();
    activeAdSlot = null;
    document.querySelectorAll('.aqvero-native-ad').forEach(slot => slot.remove());
    if (smartlinkTimer) { clearTimeout(smartlinkTimer); smartlinkTimer = null; }
    removeSmartlinkPrompt();
    // Keep the Cricket Auction fixed banner even when its own gameplay lifecycle fires.
    for (let i = persistentAdSlots.length - 1; i >= 0; i--) {
      const slot = persistentAdSlots[i];
      if (cricketAuctionPage && slot.classList.contains('aqvero-ad-bottom')) continue;
      slot.remove();
      persistentAdSlots.splice(i, 1);
    }
    if (!cricketAuctionPage || !document.querySelector('.aqvero-ad-bottom')) {
      document.body.classList.remove('aqvero-has-bottom-ad');
      document.documentElement.style.removeProperty('--aqvero-bottom-ad-space');
    }
    adsterraLoaded = false;
    if (adsterraExpiryTimer) { clearTimeout(adsterraExpiryTimer); adsterraExpiryTimer = null; }
  });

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
  function selectedZone(placement) {
    const width = Math.max(document.documentElement.clientWidth || 0, window.innerWidth || 0);
    const zones = placement === 'in-content' ? ADSTERRA_IN_CONTENT_ZONES : ADSTERRA_BOTTOM_ZONES;
    return zones.find(zone => width >= zone.min && width <= zone.max) || null;
  }
  function findInContentAnchor() {
    if (path === '/tools/business-suite' || path === '/tools/business-suite/index.html') return null;
    const main = document.querySelector('main');
    if (!main) return null;
    const hero = main.querySelector('.home-hero, .games-hero');
    if (hero) return hero;
    const intro = main.querySelector('.hero-copy, .info-lead');
    if (intro) return intro;
    return main.querySelector(':scope > section') || main.firstElementChild;
  }
  function createAdsterraSlot(placement = 'bottom', retryAttempt = 0, options = {}) {
    if (document.visibilityState !== 'visible') return;
    let finalPlacement = placement;
    let anchor = finalPlacement === 'in-content' || finalPlacement === 'home-end' ? findInContentAnchor() : null;
    if (finalPlacement === 'home-end') anchor = document.querySelector('main');
    if ((finalPlacement === 'in-content' || finalPlacement === 'home-end') && !anchor) finalPlacement = 'bottom';
    const width = Math.max(document.documentElement.clientWidth || 0, window.innerWidth || 0);
    const zone = finalPlacement === 'home-end'
      ? ADSTERRA_HOME_END_ZONES.find(z => width >= z.min && width <= z.max)
      : selectedZone(finalPlacement);
    if (!zone) return;
    if (options.scheduled) adsterraLoaded = true;
    const section = document.createElement('section');
    section.className = finalPlacement === 'bottom' ? 'aqvero-ad-slot aqvero-ad-bottom' : 'aqvero-ad-slot aqvero-ad-inline';
    section.setAttribute('aria-label', 'Advertisement');
    section.innerHTML = '<p class="aqvero-ad-label">Advertisement</p>';
    const frame = document.createElement('div');
    frame.className = 'aqvero-ad-frame';
    frame.style.width = Math.min(zone.width, document.documentElement.clientWidth || zone.width) + 'px';
    frame.style.maxWidth = '100%';
    frame.style.minHeight = zone.height + 'px';
    section.appendChild(frame);
    if (finalPlacement === 'bottom') {
      document.body.appendChild(section);
      document.body.classList.add('aqvero-has-bottom-ad');
      document.documentElement.style.setProperty('--aqvero-bottom-ad-space', (zone.height + 38) + 'px');
      if (options.persistent) persistentAdSlots.push(section);
    } else if (finalPlacement === 'home-end') {
      const footer = document.querySelector('footer');
      if (footer) {
        footer.insertAdjacentElement('beforebegin', section);
      } else if (anchor) {
        // Pages without a footer: place the ad after the complete main tool.
        anchor.insertAdjacentElement('afterend', section);
      } else {
        document.body.appendChild(section);
      }
      if (options.persistent) persistentAdSlots.push(section);
    } else {
      anchor.insertAdjacentElement('afterend', section);
    }
    if (!document.getElementById('aqvero-bottom-ad-style')) {
      const style = document.createElement('style');
      style.id = 'aqvero-bottom-ad-style';
      style.textContent = '.aqvero-analytics-consent-open .aqvero-ad-bottom{display:none!important;pointer-events:none!important}.aqvero-ad-slot{box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;max-width:100%;overflow:hidden;margin:16px auto;padding:6px 8px;background:rgba(8,14,29,.96);border:1px solid rgba(130,145,170,.3);border-radius:9px}.aqvero-ad-bottom{position:fixed;z-index:2147482000;left:0;right:0;bottom:0;width:100%;margin:0 auto;padding:5px 8px calc(5px + env(safe-area-inset-bottom,0px));border-radius:0;border-left:0;border-right:0;border-bottom:0;box-shadow:0 -5px 22px rgba(0,0,0,.24)}.aqvero-ad-inline{position:relative;width:fit-content;min-width:min(100%,300px)}.aqvero-ad-label{margin:0 0 3px;color:#aab6ca;font:9px/1.2 system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase}.aqvero-ad-frame{display:flex;align-items:center;justify-content:center;max-width:100%;overflow:hidden}.aqvero-has-bottom-ad{padding-bottom:calc(var(--aqvero-bottom-ad-space,100px) + env(safe-area-inset-bottom,0px))!important}.aqvero-has-bottom-ad main,.aqvero-has-bottom-ad footer{scroll-margin-bottom:calc(var(--aqvero-bottom-ad-space,100px) + env(safe-area-inset-bottom,0px))}';
      document.head.appendChild(style);
    }
    // Isolate each Adsterra tag so simultaneous responsive units do not overwrite window.atOptions.
    const iframe = document.createElement('iframe');
    iframe.title = 'Advertisement';
    iframe.width = String(zone.width);
    iframe.height = String(zone.height);
    iframe.loading = 'eager';
    iframe.scrolling = 'no';
    iframe.style.cssText = 'display:block;border:0;max-width:100%;overflow:hidden';
    iframe.srcdoc = '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><script>var atOptions={key:"' + zone.key + '",format:"iframe",height:' + zone.height + ',width:' + zone.width + ',params:{}};<\/script><script async data-cfasync="false" src="https://bauval.org/22/' + zone.key + '"><\/script></head><body style="margin:0"></body></html>';
    frame.appendChild(iframe);

    // Cross-country no-fill handling: the Adsterra creative runs inside a same-origin
    // srcdoc wrapper, so after a grace period we can check whether it populated content.
    // Never infer no-fill from the iframe load event alone.
    const noFillTimer = window.setTimeout(() => {
      if (!section.isConnected) return;
      let populated = false;
      try {
        const doc = iframe.contentDocument;
        populated = Boolean(doc && doc.body && (
          doc.body.children.length > 0 ||
          (doc.body.textContent || '').trim().length > 0
        ));
      } catch (_) {
        // If access is unavailable, preserve the slot rather than risk hiding a real ad.
        return;
      }
      if (populated) return;
      section.remove();
      const slotIndex = persistentAdSlots.indexOf(section);
      if (slotIndex !== -1) persistentAdSlots.splice(slotIndex, 1);
      if (activeAdSlot === section) activeAdSlot = null;
      if (finalPlacement === 'bottom' &&
          !document.querySelector('.aqvero-ad-bottom')) {
        document.body.classList.remove('aqvero-has-bottom-ad');
        document.documentElement.style.removeProperty('--aqvero-bottom-ad-space');
      }
      if (options.scheduled) {
        adsterraLoaded = false;
        if (adsterraExpiryTimer) {
          clearTimeout(adsterraExpiryTimer);
          adsterraExpiryTimer = null;
        }
        // Try the next normal rotation only after the no-fill slot is removed.
        scheduleAds();
      }
    }, 12000);
    iframe.addEventListener('load', () => {
      // The wrapper can load before the provider has finished rendering.
      // Keep the delayed inspection above as the single no-fill decision point.
    }, { once: true });
    if (options.scheduled) {
      activeAdSlot = section;
      if (adsterraExpiryTimer) clearTimeout(adsterraExpiryTimer);
      adsterraExpiryTimer = window.setTimeout(() => {
        section.remove();
        activeAdSlot = null;
        document.body.classList.remove('aqvero-has-bottom-ad');
        adsterraLoaded = false;
        adsterraExpiryTimer = null;
        scheduleAds();
      }, MIN_AD_INTERVAL);
    }
    return section;
  }
  function isUserBusy() {
    const active = document.activeElement;
    const editing = active && active.matches && active.matches('input,select,textarea,[contenteditable="true"]');
    return Boolean(editing || Date.now() - lastInteractiveActionAt < 60000);
  }
  function readAdHistory() {
    try {
      const raw = JSON.parse(localStorage.getItem(AD_HISTORY_KEY) || '[]');
      return Array.isArray(raw) ? raw.map(Number).filter(t => Number.isFinite(t) && t > Date.now() - AD_WINDOW && t <= Date.now()) : [];
    } catch (_) { return []; }
  }
  // Optional Smartlink prompt: never redirects automatically. A real user click opens the sponsor link.
  const SMARTLINK_URL = 'https://uplcm.com/4/12434201';
  const SMARTLINK_HISTORY_KEY = 'aqveroSmartlinkOpportunityHistory';
  const SMARTLINK_PAGEVIEW_COUNT_KEY = 'aqveroSmartlinkEligiblePageviews';
  const SMARTLINK_PAGEVIEWS_PER_OPPORTUNITY = 20;
  const SMARTLINK_FIRST_DELAY = 60000;
  const SMARTLINK_MIN_INTERVAL = 120000;
  const SMARTLINK_MAX_PER_WINDOW = 2;
  let smartlinkTimer = null;
  let smartlinkPrompt = null;

  // Count eligible browser page views, not raw HTTP requests or bot traffic.
  // The sponsor link is only opened after the visitor deliberately clicks its prompt.
  if (eligiblePage) {
    try {
      const count = Number(sessionStorage.getItem(SMARTLINK_PAGEVIEW_COUNT_KEY) || 0);
      sessionStorage.setItem(SMARTLINK_PAGEVIEW_COUNT_KEY, String(count + 1));
    } catch (_) {}
  }

  function readSmartlinkHistory() {
    try {
      const now = Date.now();
      const raw = JSON.parse(sessionStorage.getItem(SMARTLINK_HISTORY_KEY) || '[]');
      return Array.isArray(raw) ? raw.map(Number).filter(t => Number.isFinite(t) && t > now - AD_WINDOW && t <= now) : [];
    } catch (_) { return []; }
  }
  function removeSmartlinkPrompt() {
    if (smartlinkPrompt) smartlinkPrompt.remove();
    smartlinkPrompt = null;
  }
  function showSmartlinkPrompt() {
    if (smartlinkPrompt || document.visibilityState !== 'visible' || anyGameActive() || cricketAuctionPage || isUserBusy()) return;
    const history = readSmartlinkHistory();
    if (history.length >= SMARTLINK_MAX_PER_WINDOW) return;
    let pageviews = 0;
    try { pageviews = Number(sessionStorage.getItem(SMARTLINK_PAGEVIEW_COUNT_KEY) || 0); } catch (_) {}
    if (pageviews < SMARTLINK_PAGEVIEWS_PER_OPPORTUNITY) return;
    try { sessionStorage.setItem(SMARTLINK_PAGEVIEW_COUNT_KEY, '0'); } catch (_) {}
    const prompt = document.createElement('aside');
    prompt.className = 'aqvero-smartlink-prompt';
    prompt.setAttribute('role', 'region');
    prompt.setAttribute('aria-label', 'Optional sponsored link');
    prompt.innerHTML = '<span><small>OPTIONAL SPONSOR</small><strong>Support AQVERO</strong></span><button type="button" class="aqvero-smartlink-open">View sponsor</button><button type="button" class="aqvero-smartlink-close" aria-label="Dismiss sponsor prompt">×</button>';
    prompt.style.cssText = 'position:fixed;z-index:2147482500;right:12px;bottom:calc(var(--aqvero-bottom-ad-space,0px) + 12px + env(safe-area-inset-bottom,0px));display:flex;align-items:center;gap:10px;max-width:calc(100vw - 24px);padding:9px 10px 9px 13px;border:1px solid #53647b;border-radius:13px;background:#101a2a;color:#f4f7ff;box-shadow:0 8px 28px #0007;font:12px/1.25 system-ui,sans-serif';
    const copy = prompt.querySelector('span');
    copy.style.cssText = 'display:flex;flex-direction:column;gap:3px';
    copy.querySelector('small').style.cssText = 'font-size:9px;letter-spacing:.1em;color:#aab6ca';
    copy.querySelector('strong').style.cssText = 'font-size:13px';
    const open = prompt.querySelector('.aqvero-smartlink-open');
    open.style.cssText = 'border:0;border-radius:9px;background:#83d8c9;color:#071b1b;padding:9px 11px;font:700 12px system-ui,sans-serif;white-space:nowrap';
    const close = prompt.querySelector('.aqvero-smartlink-close');
    close.style.cssText = 'border:0;background:transparent;color:#c7d0dc;font-size:20px;padding:0 3px;line-height:1;cursor:pointer';
    open.addEventListener('click', () => {
      // window.open is intentionally called directly inside the trusted click handler.
      const opened = window.open(SMARTLINK_URL, '_blank');
      if (!opened) {
        open.textContent = 'Allow pop-ups';
        return;
      }
      try { opened.opener = null; } catch (_) {}
      const now = Date.now();
      const next = readSmartlinkHistory();
      next.push(now);
      try { sessionStorage.setItem(SMARTLINK_HISTORY_KEY, JSON.stringify(next)); } catch (_) {}
      removeSmartlinkPrompt();
      scheduleSmartlinkPrompt(SMARTLINK_MIN_INTERVAL);
    });
    close.addEventListener('click', () => {
      const now = Date.now();
      const next = readSmartlinkHistory();
      next.push(now);
      try { sessionStorage.setItem(SMARTLINK_HISTORY_KEY, JSON.stringify(next)); } catch (_) {}
      removeSmartlinkPrompt();
      scheduleSmartlinkPrompt(SMARTLINK_MIN_INTERVAL);
    });
    document.body.appendChild(prompt);
    smartlinkPrompt = prompt;
  }
  function scheduleSmartlinkPrompt(delay) {
    if (smartlinkTimer) clearTimeout(smartlinkTimer);
    if (!eligiblePage || cricketAuctionPage || gamePage) return;
    const elapsed = Date.now() - sessionStartedAt;
    const wait = Math.max(delay || 0, SMARTLINK_FIRST_DELAY - elapsed, 0);
    smartlinkTimer = window.setTimeout(() => {
      smartlinkTimer = null;
      if (document.visibilityState !== 'visible' || anyGameActive() || cricketAuctionPage || isUserBusy()) {
        scheduleSmartlinkPrompt(15000);
        return;
      }
      let pageviews = 0;
      try { pageviews = Number(sessionStorage.getItem(SMARTLINK_PAGEVIEW_COUNT_KEY) || 0); } catch (_) {}
      if (pageviews < SMARTLINK_PAGEVIEWS_PER_OPPORTUNITY) return;
      const history = readSmartlinkHistory();
      if (history.length >= SMARTLINK_MAX_PER_WINDOW) {
        scheduleSmartlinkPrompt(Math.max(1000, history[0] + AD_WINDOW - Date.now()));
        return;
      }
      if (history.length) {
        const remaining = SMARTLINK_MIN_INTERVAL - (Date.now() - Math.max(...history));
        if (remaining > 0) {
          scheduleSmartlinkPrompt(remaining);
          return;
        }
      }
      showSmartlinkPrompt();
    }, wait);
  }

  // Network pop/in-page tags are loaded only after the first 60 seconds and on eligible pages.
  // One tag is armed per deliberate page interaction; no tag is loaded during games or auctions.
  const NETWORK_TAG_HISTORY_KEY = 'aqveroNetworkTagOpportunityHistory';
  const NETWORK_TAG_LOADED_KEY = 'aqveroNetworkTagLoaded';
  const NETWORK_TAGS = [
    { id: 'adsterra-pop', name: 'Adsterra popunder', src: 'https://abscloud.org/1/1dcc43f8030c6f3dfd4a66193104dde1' },
    { id: 'monetag-12433383', name: 'Monetag OnClick 12433383', src: 'https://al5sm.com/tag.min.js', zone: '12433383' },
    { id: 'monetag-12434210', name: 'Monetag OnClick 12434210', src: 'https://al5sm.com/tag.min.js', zone: '12434210' },
    { id: 'monetag-12434214', name: 'Monetag Push 12434214', src: 'https://5gvci.com/act/files/tag.min.js?z=12434214' },
    { id: 'monetag-321347', name: 'Monetag Multitag 321347', src: 'https://quge5.com/88/tag.min.js', zone: '321347' },
    { id: 'monetag-321342', name: 'Monetag Multitag 321342', src: 'https://quge5.com/88/tag.min.js', zone: '321342' }
  ];
  let networkTagIndex = 0;
  function readNetworkTagHistory() {
    try {
      const now = Date.now();
      const raw = JSON.parse(sessionStorage.getItem(NETWORK_TAG_HISTORY_KEY) || '[]');
      return Array.isArray(raw) ? raw.map(Number).filter(t => Number.isFinite(t) && t > now - AD_WINDOW && t <= now) : [];
    } catch (_) { return []; }
  }
  function armNextNetworkTag() {
    if (!eligiblePage || cricketAuctionPage || gamePage || anyGameActive() ||
        Date.now() - sessionStartedAt < FIRST_AD_DELAY || document.visibilityState !== 'visible') return;
    const history = readNetworkTagHistory();
    if (history.length >= 2) return;
    // Enforce a two-minute gap between network-managed pop/in-page tag opportunities.
    if (history.length && Date.now() - Math.max(...history) < 120000) return;
    const used = (() => {
      try { return JSON.parse(sessionStorage.getItem(NETWORK_TAG_LOADED_KEY) || '[]'); }
      catch (_) { return []; }
    })();
    let tag = null;
    for (let i = 0; i < NETWORK_TAGS.length; i++) {
      const candidate = NETWORK_TAGS[(networkTagIndex + i) % NETWORK_TAGS.length];
      if (!used.includes(candidate.id)) {
        tag = candidate;
        networkTagIndex = (networkTagIndex + i + 1) % NETWORK_TAGS.length;
        break;
      }
    }
    if (!tag) return;
    // Record before insertion to avoid duplicate loads from rapid taps.
    history.push(Date.now());
    used.push(tag.id);
    try {
      sessionStorage.setItem(NETWORK_TAG_HISTORY_KEY, JSON.stringify(history));
      sessionStorage.setItem(NETWORK_TAG_LOADED_KEY, JSON.stringify(used));
    } catch (_) { return; }
    const script = document.createElement('script');
    script.async = true;
    script.src = tag.src;
    script.setAttribute('data-cfasync', 'false');
    if (tag.zone) script.dataset.zone = tag.zone;
    script.dataset.aqveroNetworkTag = tag.name;
    (document.head || document.documentElement).appendChild(script);
  }
  // The provider tag may react to subsequent user gestures according to its own settings.
  // We only arm at most two distinct tags in a rolling five-minute session window.
  document.addEventListener('click', () => {
    if (Date.now() - sessionStartedAt < FIRST_AD_DELAY) return;
    if (isUserBusy() || anyGameActive() || cricketAuctionPage || gamePage) return;
    armNextNetworkTag();
  }, true);

  function scheduleAds() {
    if (monetagTimer) {
      clearTimeout(monetagTimer);
      monetagTimer = null;
    }
    const elapsed = Date.now() - sessionStartedAt;
    if (elapsed < FIRST_AD_DELAY) {
      monetagTimer = window.setTimeout(scheduleAds, FIRST_AD_DELAY - elapsed);
      return;
    }
    if (document.visibilityState !== 'visible' || anyGameActive() || isUserBusy()) {
      monetagTimer = window.setTimeout(scheduleAds, 15000);
      return;
    }
    const history = readAdHistory();
    if (history.length >= MAX_ADS_PER_WINDOW) {
      monetagTimer = window.setTimeout(
        scheduleAds,
        Math.max(1000, history[0] + AD_WINDOW - Date.now())
      );
      return;
    }
    const remaining = MIN_AD_INTERVAL - (Date.now() - (history.length ? Math.max(...history) : 0));
    if (history.length && remaining > 0) {
      monetagTimer = window.setTimeout(scheduleAds, remaining);
      return;
    }
    if (adsterraLoaded) return;

    let next = 'adsterra';
    try { next = localStorage.getItem(NEXT_FORMAT_KEY) || 'adsterra'; } catch (_) {}
    try {
      history.push(Date.now());
      localStorage.setItem(AD_HISTORY_KEY, JSON.stringify(history));
      localStorage.setItem(NEXT_FORMAT_KEY, next === 'adsterra' ? 'monetag' : 'adsterra');
    } catch (_) {}

    if (next === 'monetag' && !monetagLoaded && path !== '/games') {
      injectMonetagInpage();
      // Always schedule the next eligible rotation; do not depend on another user click.
      monetagTimer = window.setTimeout(scheduleAds, MIN_AD_INTERVAL);
      return;
    }

    let placement = 'bottom';
    if (isIndividualTool) {
      // Large rotating units belong after the complete tool, never above its controls.
      placement = 'home-end';
    } else if (window.innerWidth <= 767) {
      try {
        placement = localStorage.getItem(NEXT_MOBILE_PLACEMENT_KEY) || 'bottom';
        localStorage.setItem(NEXT_MOBILE_PLACEMENT_KEY, placement === 'bottom' ? 'in-content' : 'bottom');
      } catch (_) {}
    }
    // Mark this as a scheduled slot so its expiry/no-fill path releases the rotation.
    createAdsterraSlot(placement, 0, { scheduled: true });
  }
  ['click','change','submit'].forEach(type => document.addEventListener(type, event => {
    if (event.target && event.target.closest && event.target.closest('main')) {
      lastInteractiveActionAt = Date.now();
      if (monetagTimer) clearTimeout(monetagTimer);
      monetagTimer = window.setTimeout(scheduleAds, 60000);
    }
  }, true));
  document.addEventListener('focusin', event => {
    if (event.target && event.target.matches && event.target.matches('input,select,textarea,[contenteditable="true"]')) {
      if (monetagTimer) { clearTimeout(monetagTimer); monetagTimer = null; }
    }
  });
  document.addEventListener('focusout', () => {
    if (monetagTimer) clearTimeout(monetagTimer);
    monetagTimer = window.setTimeout(scheduleAds, 60000);
  });
  window.addEventListener('storage', event => { if (event.key === ACTIVE_GAMES_KEY && !anyGameActive()) scheduleAds(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      if (monetagTimer !== null) { clearTimeout(monetagTimer); monetagTimer = null; }
      return;
    }
    scheduleAds();
  });
  // One responsive NativeBanner placement at the end of eligible page content.
  // Keep it out of active games, Cricket Auction sessions and post-game screens.
  function loadNativeBannerPlacement() {
    if (document.visibilityState !== 'visible' || anyGameActive() ||
        gamePage || isGameScreen || cricketAuctionPage || postGamePage) return;
    const containerId = 'container-1dbaafffb79577a38949505186ee75e2';
    if (document.getElementById(containerId)) return;
    const main = document.querySelector('main');
    if (!main) return;

    const section = document.createElement('section');
    section.className = 'aqvero-ad-slot aqvero-ad-inline aqvero-native-ad';
    section.setAttribute('aria-label', 'Advertisement');
    section.innerHTML = '<p class="aqvero-ad-label">Advertisement</p>';
    const container = document.createElement('div');
    container.id = containerId;
    container.style.cssText = 'width:100%;max-width:100%;min-height:90px;display:flex;align-items:center;justify-content:center;overflow:hidden';
    section.appendChild(container);

    const footer = document.querySelector('footer');
    if (footer) {
      footer.insertAdjacentElement('beforebegin', section);
    } else {
      // Never put a page-end NativeBanner before the main tool when no footer exists.
      main.insertAdjacentElement('afterend', section);
    }

    // Insert the container before the provider script so its target is present
    // even when the async script executes immediately.
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://bauval.org/21/1dbaafffb79577a38949505186ee75e2';
    script.setAttribute('data-cfasync', 'false');
    script.dataset.aqveroZone = 'NativeBanner_1';
    container.insertAdjacentElement('afterend', script);
  }

  // AdSense inventory: rotate the four publisher-created units across eligible pages.
  // One AdSense unit per page view avoids stacking multiple AdSense creatives together.
  // Game screens, Cricket Auction pages and active gameplay are deliberately excluded.
  function loadAdSensePlacement() {
    if (document.visibilityState !== 'visible' || gamePage || isGameScreen ||
        cricketAuctionPage || postGamePage || anyGameActive()) return;
    if (document.querySelector('ins.adsbygoogle[data-aqvero-adsense-unit]')) return;
    const main = document.querySelector('main');
    if (!main) return;

    const units = [
      { slot: '3577003998', format: 'fluid', layout: 'in-article', placement: 'content' },
      { slot: '9333114746', format: 'auto', responsive: true, placement: 'end' },
      { slot: '6812048134', format: 'autorelaxed', placement: 'end' },
      { slot: '5053737191', format: 'fluid', layoutKey: '-gw-3+1f-3d+2z', placement: 'content' }
    ];
    let index = 0;
    try {
      index = Number(localStorage.getItem('aqveroAdSenseUnitIndex') || 0) % units.length;
      localStorage.setItem('aqveroAdSenseUnitIndex', String((index + 1) % units.length));
    } catch (_) {
      // Stable fallback when browser storage is unavailable.
      index = Math.abs(Array.from(path).reduce((sum, char) => sum + char.charCodeAt(0), 0)) % units.length;
    }
    const unit = units[index];
    const section = document.createElement('section');
    section.className = 'aqvero-ad-slot aqvero-ad-inline aqvero-adsense-slot';
    section.setAttribute('aria-label', 'Advertisement');
    section.innerHTML = '<p class="aqvero-ad-label">Advertisement</p>';

    const ad = document.createElement('ins');
    ad.className = 'adsbygoogle';
    ad.dataset.aqveroAdsenseUnit = unit.slot;
    ad.style.cssText = 'display:block;width:100%;min-width:0;text-align:center';
    ad.setAttribute('data-ad-client', ADSENSE_CLIENT);
    ad.setAttribute('data-ad-slot', unit.slot);
    ad.setAttribute('data-ad-format', unit.format);
    if (unit.layout) ad.setAttribute('data-ad-layout', unit.layout);
    if (unit.layoutKey) ad.setAttribute('data-ad-layout-key', unit.layoutKey);
    if (unit.responsive) ad.setAttribute('data-full-width-responsive', 'true');
    section.appendChild(ad);

    if (unit.placement === 'content') {
      const anchor = findInContentAnchor();
      if (anchor && anchor.parentNode) anchor.insertAdjacentElement('afterend', section);
      else {
        const footer = document.querySelector('footer');
        if (footer) footer.insertAdjacentElement('beforebegin', section);
        else main.insertAdjacentElement('afterend', section);
      }
    } else {
      const footer = document.querySelector('footer');
      if (footer) footer.insertAdjacentElement('beforebegin', section);
      else main.insertAdjacentElement('afterend', section);
    }

    // The shared AdSense library is loaded once near the top of ads.js.
    // AdSense's queue supports push() while the async library is still loading.
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch (_) {
      // A blocked provider script should not break AQVERO tools or navigation.
    }
  }

  function loadImmediateCorePlacements() {
    if (document.visibilityState !== 'visible') return;
    // Every Cricket Auction page gets the fixed banner; timed overlays/popunders remain blocked.
    const gameplayActive = gamePage || (isGameScreen && !postGamePage) || anyGameActive();
    if (cricketAuctionPage || !gameplayActive) {
      if (!document.querySelector('.aqvero-ad-bottom')) createAdsterraSlot('bottom', 0, { persistent: true });
    }
    if (path === '/') createAdsterraSlot('home-end', 0, { persistent: true });
    loadNativeBannerPlacement();
    loadAdSensePlacement();
  }

  // Generation/download opportunities are counted per browser tab session.
  // First qualifying action shows an ad; then every third qualifying action (4th, 7th, 10th...).
  const ACTION_COUNT_KEY = 'aqveroGenerateDownloadActionCount';
  let actionAdSlot = null;
  function isGenerateOrDownloadAction(target) {
    if (!target || !target.closest) return false;
    const control = target.closest('button, a, input[type="button"], input[type="submit"]');
    if (!control) return false;
    const label = [
      control.innerText, control.textContent, control.getAttribute('aria-label'),
      control.getAttribute('title'), control.value, control.id
    ].filter(Boolean).join(' ').toLowerCase();
    return /generate|download|export|merge|split|compress|convert|create pdf|create image|resize|watermark|extract pages|rotate and download|save file/.test(label);
  }
  function handleGenerateDownloadAction(event) {
    if (!isGenerateOrDownloadAction(event.target)) return;
    if (protectedToolPage || cricketAuctionPage || gamePage || anyGameActive()) return;
    let count = 0;
    try {
      count = Number(sessionStorage.getItem(ACTION_COUNT_KEY) || 0) + 1;
      sessionStorage.setItem(ACTION_COUNT_KEY, String(count));
    } catch (_) { return; }
    if (count !== 1 && (count - 1) % 3 !== 0) return;
    // Wait until the tool's click handler has run; never block its output or download.
    window.setTimeout(() => {
      if (document.visibilityState !== 'visible' || anyGameActive()) return;
      if (actionAdSlot && actionAdSlot.isConnected) actionAdSlot.remove();
      actionAdSlot = createAdsterraSlot('in-content');
      if (actionAdSlot) {
        // A clearly labelled, optional direct sponsor link sits below the ad creative.
        // It opens only after a deliberate click and never replaces the tool's output/download.
        const sponsor = document.createElement('a');
        sponsor.href = SMARTLINK_URL;
        sponsor.target = '_blank';
        sponsor.rel = 'sponsored nofollow noopener noreferrer';
        sponsor.textContent = 'Visit sponsor';
        sponsor.setAttribute('aria-label', 'Optional sponsored link — Visit sponsor');
        sponsor.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;margin:6px auto 2px;padding:8px 13px;border:1px solid #71809a;border-radius:8px;background:#17263a;color:#eaf4ff;font:600 12px system-ui,sans-serif;text-decoration:none';
        actionAdSlot.appendChild(sponsor);
        window.setTimeout(() => {
          if (actionAdSlot && actionAdSlot.isConnected) actionAdSlot.remove();
          actionAdSlot = null;
        }, ACTION_AD_DISPLAY_DURATION);
      }
    }, 700);
  }
  document.addEventListener('click', handleGenerateDownloadAction, true);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      loadImmediateCorePlacements();
      scheduleAds();
      scheduleSmartlinkPrompt();
    }, { once: true });
  } else {
    loadImmediateCorePlacements();
    scheduleAds();
    scheduleSmartlinkPrompt();
  }
})();


/* AQVERO contextual tool discovery. Kept separate from ad placements. */
(() => {
  const tools = {
    "ai-shorts-studio":[["Social Media Manager","/tools/social-media-manager/","Plan the posts that support your videos."],["Creative Studio","/tools/creative-studio/","Create supporting visual assets."],["SEO Toolkit","/tools/seo-toolkit/","Prepare search-friendly titles and metadata."]],
    "before-you-share":[["Image Master","/tools/image-master/","Resize or optimise the image before sharing."],["Password Generator","/tools/password-generator/","Create stronger passwords for your accounts."],["PDF Suite","/tools/pdf-suite/","Organise documents before sending them."]],
    "business-suite":[["QR Generator","/tools/qr-generator/","Give customers a quick route to your business links."],["Restaurant Menu Maker","/tools/restaurant-menu-maker/","Create a digital menu for customers."],["Finance Master","/tools/finance-master/","Estimate common business and money calculations."]],
    "scientific-calculator":[["Finance Master","/tools/finance-master/","Explore everyday financial calculations."],["Unit Converter","/tools/unit-converter/","Convert common measurements."],["Student Toolkit","/tools/student-toolkit/","Organise your study workflow."]],
    "resume-builder":[["PDF Suite","/tools/pdf-suite/","Organise your finished resume as a PDF."],["Word Counter","/tools/word-counter/","Check the length of your resume text."],["Translator","/tools/translator/","Translate text when preparing applications."]],
    "qr-generator":[["Restaurant Menu Maker","/tools/restaurant-menu-maker/","Pair a QR code with a digital restaurant menu."],["Business Suite","/tools/business-suite/","Manage other everyday business tasks."],["Price Tracker","/tools/price-tracker/","Keep an eye on products and prices."]],
    "universal-converter":[["PDF Suite","/tools/pdf-suite/","Merge, split and organise PDF documents."],["Image Master","/tools/image-master/","Resize and batch-process images."],["Translator","/tools/translator/","Translate text from your documents."]],
    "restaurant-menu-maker":[["QR Generator","/tools/qr-generator/","Share your menu with a scannable QR code."],["Business Suite","/tools/business-suite/","Handle other small-business workflows."],["Price Tracker","/tools/price-tracker/","Track products and shopping prices."]],
    "age-calculator":[["Scientific Calculator","/tools/scientific-calculator/","Solve more advanced calculations."],["Unit Converter","/tools/unit-converter/","Convert everyday measurements."],["Student Toolkit","/tools/student-toolkit/","Plan study sessions and tasks."]],
    "creative-studio":[["Image Master","/tools/image-master/","Prepare images for your designs."],["AI Shorts Studio","/tools/ai-shorts-studio/","Turn content ideas into short-video packages."],["Social Media Manager","/tools/social-media-manager/","Plan where and when to publish."]],
    "crypto-profitability":[["Finance Master","/tools/finance-master/","Explore broader financial calculations."],["Global Money Toolkit","/tools/global-money-toolkit/","Work with currencies and cross-border estimates."],["Income Tax Calculator","/tools/tax-calculator/","Explore indicative personal tax estimates."]],
    "global-money-toolkit":[["Finance Master","/tools/finance-master/","Run everyday finance calculations."],["Income Tax Calculator","/tools/tax-calculator/","Estimate income tax in supported countries."],["Price Tracker","/tools/price-tracker/","Track products across shopping destinations."]],
    "image-master":[["Creative Studio","/tools/creative-studio/","Create simple graphics and visual assets."],["BeforeYouShare","/tools/before-you-share/","Hide sensitive details before sharing screenshots."],["Universal File Converter","/tools/universal-converter/","Convert supported image and document formats."]],
    "password-generator":[["BeforeYouShare","/tools/before-you-share/","Protect sensitive details in screenshots."],["Student Toolkit","/tools/student-toolkit/","Organise your study tasks."],["Business Suite","/tools/business-suite/","Explore useful business utilities."]],
    "social-media-manager":[["AI Shorts Studio","/tools/ai-shorts-studio/","Prepare short-form video content."],["Creative Studio","/tools/creative-studio/","Make supporting social graphics."],["SEO Toolkit","/tools/seo-toolkit/","Improve titles and search previews."]],
    "seo-toolkit":[["Social Media Manager","/tools/social-media-manager/","Coordinate content publishing."],["AI Shorts Studio","/tools/ai-shorts-studio/","Create short-form content packages."],["Word Counter","/tools/word-counter/","Check copy length and readability basics."]],
    "pdf-suite":[["Universal File Converter","/tools/universal-converter/","Convert supported files and create PDFs."],["Resume Builder","/tools/resume-builder/","Create a professional resume."],["BeforeYouShare","/tools/before-you-share/","Redact sensitive screenshot details."]],
    "student-toolkit":[["Student Widget","/tools/student-widget/","Keep a compact study workspace handy."],["Scientific Calculator","/tools/scientific-calculator/","Work through scientific calculations."],["Word Counter","/tools/word-counter/","Check assignment word and character counts."]],
    "text-case-converter":[["Word Counter","/tools/word-counter/","Count words and characters after editing."],["Translator","/tools/translator/","Translate your edited text."],["SEO Toolkit","/tools/seo-toolkit/","Prepare titles and search snippets."]],
    "translator":[["Word Counter","/tools/word-counter/","Check the length of translated text."],["Resume Builder","/tools/resume-builder/","Prepare professional application documents."],["Student Toolkit","/tools/student-toolkit/","Organise your learning workflow."]],
    "unit-converter":[["Scientific Calculator","/tools/scientific-calculator/","Handle more advanced calculations."],["Finance Master","/tools/finance-master/","Explore money and finance calculations."],["Age Calculator","/tools/age-calculator/","Calculate age and date differences."]],
    "word-counter":[["Text Case Converter","/tools/text-case-converter/","Change the capitalisation of your text."],["Translator","/tools/translator/","Translate your text into another language."],["Resume Builder","/tools/resume-builder/","Build a structured professional resume."]],
    "student-widget":[["Student Toolkit","/tools/student-toolkit/","Use a fuller study-planning workspace."],["Scientific Calculator","/tools/scientific-calculator/","Solve scientific calculations."],["Word Counter","/tools/word-counter/","Check assignment length."]],
    "instagram-downloader":[["Social Media Manager","/tools/social-media-manager/","Plan and organise social content."],["AI Shorts Studio","/tools/ai-shorts-studio/","Prepare short-form video ideas."],["Creative Studio","/tools/creative-studio/","Create supporting visual assets."]],
    "price-tracker":[["Smart Shop","/deals/","Explore retailer shopping destinations."],["Global Money Toolkit","/tools/global-money-toolkit/","Compare currency and cross-border costs."],["Finance Master","/tools/finance-master/","Run everyday financial calculations."]],
    "tax-calculator":[["Finance Master","/tools/finance-master/","Explore GST, EMI and other finance calculations."],["Global Money Toolkit","/tools/global-money-toolkit/","Work with international money estimates."],["Business Suite","/tools/business-suite/","Explore practical business workflows."]],
    "finance-master":[["Income Tax Calculator","/tools/tax-calculator/","Estimate personal income tax separately."],["Global Money Toolkit","/tools/global-money-toolkit/","Explore currency and international money tools."],["Scientific Calculator","/tools/scientific-calculator/","Use a general scientific calculator."]]
  };
  const slug = location.pathname.replace(/\/+$/, "").split("/").pop();
  const picks = tools[slug];
  if (!picks || document.querySelector("[data-aqvero-related-tools]")) return;
  const section = document.createElement("section");
  section.setAttribute("data-aqvero-related-tools", "");
  section.setAttribute("aria-labelledby", "aqvero-related-title");
  section.innerHTML = '<div class="aqvero-related-head"><span>MORE FROM AQVERO</span><h2 id="aqvero-related-title">Continue your workflow</h2><p>Useful next steps selected for this tool — open only what you need.</p></div><div class="aqvero-related-grid"></div>';
  const grid = section.querySelector(".aqvero-related-grid");
  picks.forEach(([name, href, description]) => {
    const a = document.createElement("a");
    a.className = "aqvero-related-card";
    a.href = href;
    const title = document.createElement("strong");
    title.textContent = name;
    const copy = document.createElement("span");
    copy.textContent = description;
    const action = document.createElement("small");
    action.textContent = "Explore tool →";
    a.append(title, copy, action);
    grid.appendChild(a);
  });
  const style = document.createElement("style");
  style.textContent = '[data-aqvero-related-tools]{max-width:1050px;margin:34px auto 42px;padding:22px;border:1px solid #2b3c57;border-radius:18px;background:linear-gradient(145deg,#14243a,#0f192a);color:#f4f7ff;font-family:system-ui,sans-serif}[data-aqvero-related-tools] .aqvero-related-head>span{font-size:10px;letter-spacing:1.5px;font-weight:800;color:#75e1d5}[data-aqvero-related-tools] h2{font-size:clamp(21px,3vw,27px);margin:7px 0}[data-aqvero-related-tools] p{font-size:13px;line-height:1.6;color:#aab8ce;margin:0}[data-aqvero-related-tools] .aqvero-related-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:11px;margin-top:17px}[data-aqvero-related-tools] .aqvero-related-card{display:flex;flex-direction:column;gap:7px;min-width:0;padding:15px;border:1px solid #334761;border-radius:12px;background:#101a2b;color:#f4f7ff;text-decoration:none;transition:border-color .18s,transform .18s}[data-aqvero-related-tools] .aqvero-related-card:hover{border-color:#75e1d5;transform:translateY(-2px)}[data-aqvero-related-tools] .aqvero-related-card strong{font-size:14px}[data-aqvero-related-tools] .aqvero-related-card span{font-size:12px;line-height:1.5;color:#b2bfd3}[data-aqvero-related-tools] .aqvero-related-card small{font-size:11px;font-weight:700;color:#75e1d5;margin-top:auto;padding-top:5px}@media(max-width:650px){[data-aqvero-related-tools]{margin:25px 14px 32px;padding:16px}[data-aqvero-related-tools] .aqvero-related-grid{grid-template-columns:1fr;gap:8px}[data-aqvero-related-tools] .aqvero-related-card{padding:13px}}';
  section.prepend(style);
  const main = document.querySelector("main");
  const footer = document.querySelector("footer");
  if (main) main.appendChild(section);
  else if (footer && footer.parentNode) footer.parentNode.insertBefore(section, footer);
  else document.body.appendChild(section);
})();
