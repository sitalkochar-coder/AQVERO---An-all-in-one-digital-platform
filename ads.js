  'use strict';

  // Shared monetization policy for aqvero.in, www.aqvero.in and x.aqvero.in.
  // This is a density profile, not a per-visitor frequency cap.
  const hostname = String(window.location.hostname || '').toLowerCase();
  const isAQVEROX = hostname === 'x.aqvero.in';
  const monetizationProfile = Object.freeze({
    version: 1,
    hostname,
    experience: isAQVEROX ? 'x' : 'standard',
    networks: Object.freeze({
      affiliate: 'primary',
      adsense: 'when-approved-and-available',
      adsterra: 'last-resort-backup',
      monetag: 'excluded'
    }),
    campaignPolicy: Object.freeze({
      approvedCampaignsOnly: true,
      approvedAccessStatus: 'approved',
      neverInferGlobalEligibility: true,
      refreshHours: 12,
      refreshFallbackHours: 24,
      countryFirst: true,
      neighbouringCountryFallback: 'confirmed-delivery-or-service-only',
      internationalFallback: 'confirmed-eligibility-only',
      replacement: ['same-or-related-category', 'best-approved-category', 'empty-slot'],
      ranking: ['brand-trust', 'purchase-probability', 'expected-rpm', 'confirmed-cpc'],
      requireVerifiedTracking: true
    }),
    density: Object.freeze(isAQVEROX ? {
      desktop: Object.freeze({ topTarget: 6, layout: 'high' }),
      mobile: Object.freeze({ topTarget: 2, layout: 'moderate' }),
      tablet: Object.freeze({ topTarget: 3, layout: 'moderate' })
    } : {
      desktop: Object.freeze({ topTarget: 3, layout: 'standard' }),
      mobile: Object.freeze({ topTarget: 1, layout: 'light' }),
      tablet: Object.freeze({ topTarget: 2, layout: 'standard' })
    }),
    frequencyCap: null,
    personalization: Object.freeze({
      anonymousStorage: 'device-local',
      authenticatedStorage: 'account-synced',
      allowBehaviourSignals: true,
      optOutStopsPersonalizationOnly: true,
      clearHistoryAvailable: true
    }),
    disclosure: Object.freeze({
      placementLabel: 'Sponsored / Affiliate',
      fullText: 'AQVERO may earn a commission from qualifying purchases.',
      fullDisclosureAtContentEnd: true
    }),
    analytics: Object.freeze({
      enabled: true,
      track: ['impressions', 'clicks', 'ctr', 'conversions', 'confirmed-commissions', 'cpc-revenue', 'country', 'device', 'campaign'],
      distinguishEstimatedAndConfirmedRevenue: true,
      optimization: 'performance-guided'
    })
  });
  window.AQVERO_MONETIZATION = monetizationProfile;
ising.
   Google AdSense is temporarily paused. Adsterra placements remain enabled.
   Active games/tools are excluded from timed ads, while Cricket Auction keeps its fixed banner. */
(() => {
  'use strict';

  if (window.__AQVERO_AD_ROTATOR__) return;
  window.__AQVERO_AD_ROTATOR__ = true;

  const FIRST_AD_DELAY = 60000;
  const MIN_AD_INTERVAL = 5 * 60 * 1000;
  const MAX_ADS_PER_WINDOW = 1;
  const ACTION_AD_DISPLAY_DURATION = 90 * 1000;
  const AD_WINDOW = 5 * 60 * 1000;
  const AD_HISTORY_KEY = 'aqveroAdOpportunityHistory';
  const NEXT_MOBILE_PLACEMENT_KEY = 'aqveroNextMobilePlacement';
  const ACTIVE_GAMES_KEY = 'aqveroActiveGameTabs';
  const ADSTERRA_BOTTOM_ZONES = [
    { key: 'd335fc5653209baceabf8d4c76e3ce90', width: 320, height: 50, min: 0, max: 767 },
    { key: '1722073f978f39256815b5a44b91396f', width: 468, height: 60, min: 768, max: 1023 },
    { key: '376291e8f7e7232ef2429bfce5a35771', width: 728, height: 90, min: 1024, max: Infinity }
  ];
  const ADSTERRA_IN_CONTENT_ZONES = [
    { key: '04d7b9dfdc51124238141a86badbaaec', width: 300, height: 250, min: 0, max: 767 },
    { key: '376291e8f7e7232ef2429bfce5a35771', width: 728, height: 90, min: 768, max: Infinity }
  ];
  // Use the configured large end-of-content format by viewport:
  // 300x250 on mobile and the available 728x90 leaderboard on wider screens.
  const ADSTERRA_HOME_END_ZONES = [
    { key: '04d7b9dfdc51124238141a86badbaaec', width: 300, height: 250, min: 0, max: 767 },
    { key: '376291e8f7e7232ef2429bfce5a35771', width: 728, height: 90, min: 768, max: Infinity }
  ];

  let sessionStartedAt = Date.now();
  try {
    const saved = Number(sessionStorage.getItem('aqveroAdSessionStartedAt'));
    if (saved > 0 && saved <= Date.now()) sessionStartedAt = saved;
    else sessionStorage.setItem('aqveroAdSessionStartedAt', String(sessionStartedAt));
  } catch (_) {}

  let path = window.location.pathname;
  while (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1);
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

  // Add structured application data to real tool pages (not category hubs,
  // retired pages, or legacy redirects). The JSON-LD is attached inside <head>.
  const schemaToolSlugs = new Set([
    'age-calculator', 'ai-shorts-studio', 'before-you-share', 'business-suite',
    'creative-studio', 'crypto-profitability', 'finance-master',
    'global-money-toolkit', 'image-master', 'instagram-downloader',
    'password-generator', 'pdf-suite', 'price-tracker', 'qr-generator',
    'restaurant-menu-maker', 'resume-builder', 'scientific-calculator',
    'seo-toolkit', 'social-media-manager', 'student-toolkit', 'student-widget',
    'tax-calculator', 'text-case-converter', 'translator', 'unit-converter',
    'universal-converter', 'word-counter'
  ]);
  const toolSlug = path.split('/').filter(Boolean).pop();
  if (isIndividualTool && schemaToolSlugs.has(toolSlug) &&
      !document.getElementById('aqvero-webapplication-jsonld')) {
    const titleText = (document.querySelector('h1')?.textContent ||
      document.title || 'AQVERO Web Application').replace(/\s+/g, ' ').trim();
    const appName = titleText.replace(/\s*[|—-]\s*AQVERO\s*$/i, '').trim();
    const description = document.querySelector('meta[name="description"]')?.content?.trim() ||
      (toolSlug === 'student-widget'
        ? 'A free browser-based study widget for organising learning and exam preparation.'
        : appName + ' — a free browser-based tool from AQVERO.');
    const canonical = document.querySelector('link[rel="canonical"]')?.href ||
      (window.location.origin + window.location.pathname);
    const schema = {
      '@context': 'https://schema.org',
      '@type': ['SoftwareApplication', 'WebApplication'],
      name: appName,
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'Any',
      description,
      url: canonical,
      isAccessibleForFree: true,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'INR'
      },
      publisher: {
        '@type': 'Organization',
        name: 'AQVERO',
        url: 'https://aqvero.in/'
      }
    };
    const jsonLd = document.createElement('script');
    jsonLd.id = 'aqvero-webapplication-jsonld';
    jsonLd.type = 'application/ld+json';
    jsonLd.textContent = JSON.stringify(schema);
    (document.head || document.documentElement).appendChild(jsonLd);
  }

  if (!eligiblePage) return;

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
  let adRotationTimer = null;
  let lastInteractiveActionAt = 0;

  window.addEventListener('aqvero:game-start', () => {
    if (activeAdSlot) activeAdSlot.remove();
    activeAdSlot = null;
    document.querySelectorAll('.aqvero-native-ad').forEach(slot => slot.remove());
    // The fixed bottom banner is the only Adsterra format and remains visible
    // during games; all non-fixed/persistent placements are removed.
    for (let i = persistentAdSlots.length - 1; i >= 0; i--) {
      const slot = persistentAdSlots[i];
      if (slot.classList.contains('aqvero-ad-bottom')) continue;
      slot.remove();
      persistentAdSlots.splice(i, 1);
    }
    if (!document.querySelector('.aqvero-ad-bottom')) {
      document.body.classList.remove('aqvero-has-bottom-ad');
      document.documentElement.style.removeProperty('--aqvero-bottom-ad-space');
    }
    adsterraLoaded = false;
    if (adsterraExpiryTimer) { clearTimeout(adsterraExpiryTimer); adsterraExpiryTimer = null; }
  });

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
    section.className = finalPlacement === 'bottom'
      ? 'aqvero-ad-slot aqvero-ad-bottom'
      : finalPlacement === 'home-end'
        ? 'aqvero-ad-slot aqvero-ad-inline aqvero-ad-home-end'
        : 'aqvero-ad-slot aqvero-ad-inline';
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
    }, 30000);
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
  // The remaining optional network tag is Adsterra only; it is armed after a deliberate interaction.
  const NETWORK_TAG_HISTORY_KEY = 'aqveroNetworkTagOpportunityHistory';
  const NETWORK_TAG_LOADED_KEY = 'aqveroNetworkTagLoaded';
  const NETWORK_TAGS = [
    { id: 'adsterra-pop', name: 'Adsterra popunder', src: 'https://abscloud.org/1/1dcc43f8030c6f3dfd4a66193104dde1' },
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
    return; // Popunder and all network-managed Adsterra tags are disabled.
    // Do not let a popunder steal focus or interrupt navigation on desktop browsers.
    if (window.innerWidth > 767 || !eligiblePage || cricketAuctionPage || gamePage || anyGameActive() ||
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
    return; // No timed, rotating, page-end or in-content Adsterra placements.
    if (adRotationTimer) {
      clearTimeout(adRotationTimer);
      adRotationTimer = null;
    }
    const elapsed = Date.now() - sessionStartedAt;
    if (elapsed < FIRST_AD_DELAY) {
      adRotationTimer = window.setTimeout(scheduleAds, FIRST_AD_DELAY - elapsed);
      return;
    }
    if (document.visibilityState !== 'visible' || anyGameActive() || isUserBusy()) {
      adRotationTimer = window.setTimeout(scheduleAds, 15000);
      return;
    }
    const history = readAdHistory();
    if (history.length >= MAX_ADS_PER_WINDOW) {
      adRotationTimer = window.setTimeout(
        scheduleAds,
        Math.max(1000, history[0] + AD_WINDOW - Date.now())
      );
      return;
    }
    const remaining = MIN_AD_INTERVAL - (Date.now() - (history.length ? Math.max(...history) : 0));
    if (history.length && remaining > 0) {
      adRotationTimer = window.setTimeout(scheduleAds, remaining);
      return;
    }
    if (adsterraLoaded) return;
    // Immediate persistent placements already satisfy the page's ad opportunity.
    // Do not inject a second scheduled overlay/inline ad on top of them.
    if (document.querySelector('.aqvero-ad-home-end, .aqvero-ad-bottom')) return;

    try {
      history.push(Date.now());
      localStorage.setItem(AD_HISTORY_KEY, JSON.stringify(history));
    } catch (_) {}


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
      if (adRotationTimer) clearTimeout(adRotationTimer);
      adRotationTimer = window.setTimeout(scheduleAds, 60000);
    }
  }, true));
  document.addEventListener('focusin', event => {
    if (event.target && event.target.matches && event.target.matches('input,select,textarea,[contenteditable="true"]')) {
      if (adRotationTimer) { clearTimeout(adRotationTimer); adRotationTimer = null; }
    }
  });
  document.addEventListener('focusout', () => {
    if (adRotationTimer) clearTimeout(adRotationTimer);
    adRotationTimer = window.setTimeout(scheduleAds, 60000);
  });
  window.addEventListener('storage', event => { if (event.key === ACTIVE_GAMES_KEY && !anyGameActive()) scheduleAds(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      if (adRotationTimer !== null) { clearTimeout(adRotationTimer); adRotationTimer = null; }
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

  function loadImmediateCorePlacements() {
    if (document.visibilityState !== 'visible') return;
    // Fixed responsive bottom banner is retained on every eligible page,
    // including active games and Cricket Auction. No other Adsterra units load.
    if (!document.querySelector('.aqvero-ad-bottom')) {
      createAdsterraSlot('bottom', 0, { persistent: true });
    }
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
    return; // Never show Adsterra after generate/download actions.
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
        // Keep the tool's output/download unobstructed; only the normal Adsterra creative is shown.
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
    }, { once: true });
  } else {
    loadImmediateCorePlacements();
    scheduleAds();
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


/* AQVERO sponsored Amazon offers: contextual placements on selected pages.
   Each card opens only its own supplied affiliate destination; no automatic redirects. */
(() => {
  'use strict';
  const pathParts = window.location.pathname.split('/').filter(Boolean);
  const path = pathParts.length ? '/' + pathParts.join('/') : '/';
  const audible = {
    label: 'SPONSORED · AMAZON AFFILIATE',
    title: 'Audible Premium',
    description: 'Explore Audible membership and audiobook listening options.',
    href: 'https://amzn.to/3XFjAIr',
    cta: 'Explore Audible'
  };
  const business = {
    label: 'SPONSORED · AMAZON AFFILIATE',
    title: 'Amazon Business',
    description: 'Explore Amazon Business purchasing options for organisations and business needs.',
    href: 'https://amzn.to/4tQTRso',
    cta: 'Explore Amazon Business'
  };
  const placements = {
    '/': { title: 'Featured Amazon offers', intro: 'Selected offers from our affiliate partners. Your support helps keep AQVERO free.', offers: [audible, business], anchor: '.home-hero' },
    '/tools': { title: 'Featured Amazon offers', intro: 'Useful services and business-shopping options, clearly marked as sponsored.', offers: [audible, business], anchor: '.directory-intro' },
    '/tools/business-suite': { title: 'Business shopping pick', intro: 'A sponsored option for business purchasing.', offers: [business], anchor: 'main > *' },
    '/tools/students': { title: 'Listen and learn', intro: 'A sponsored audiobook-listening option for study breaks and learning on the go.', offers: [audible], anchor: 'main > *' },
    '/tools/student-toolkit': { title: 'Listen and learn', intro: 'A sponsored audiobook-listening option for study breaks and learning on the go.', offers: [audible], anchor: 'main > *' }
  };
  const config = placements[path];
  if (!config || document.querySelector('[data-aqvero-sponsored-amazon]')) return;
  const main = document.querySelector('main');
  if (!main) return;
  const anchor = main.querySelector(config.anchor) || main.firstElementChild;
  if (!anchor) return;

  const section = document.createElement('section');
  section.setAttribute('data-aqvero-sponsored-amazon', '');
  section.setAttribute('aria-labelledby', 'aqvero-sponsored-amazon-title');
  const heading = document.createElement('h2');
  heading.id = 'aqvero-sponsored-amazon-title';
  heading.textContent = config.title;
  const intro = document.createElement('p');
  intro.className = 'aqvero-sponsored-intro';
  intro.textContent = config.intro;
  const grid = document.createElement('div');
  grid.className = 'aqvero-sponsored-grid';

  config.offers.forEach(offer => {
    const card = document.createElement('article');
    card.className = 'aqvero-sponsored-card';
    const label = document.createElement('span');
    label.className = 'aqvero-sponsored-label';
    label.textContent = offer.label;
    const title = document.createElement('h3');
    title.textContent = offer.title;
    const description = document.createElement('p');
    description.textContent = offer.description;
    const link = document.createElement('a');
    link.href = offer.href;
    link.target = '_blank';
    link.rel = 'sponsored nofollow noopener noreferrer';
    link.textContent = offer.cta + ' →';
    const disclosure = document.createElement('small');
    disclosure.textContent = 'As an Amazon Associate, AQVERO may earn from qualifying purchases.';
    card.append(label, title, description, link, disclosure);
    grid.appendChild(card);
  });
  section.append(heading, intro, grid);
  const style = document.createElement('style');
  style.textContent = '[data-aqvero-sponsored-amazon]{box-sizing:border-box;max-width:1160px;margin:26px auto;padding:20px;border:1px solid #344866;border-radius:17px;background:linear-gradient(145deg,#14243a,#101a2c);color:#f4f7ff;font-family:system-ui,sans-serif}[data-aqvero-sponsored-amazon] h2{font-size:clamp(20px,3vw,26px);margin:0 0 6px}[data-aqvero-sponsored-amazon] .aqvero-sponsored-intro{margin:0;color:#aebbd0;font-size:12px;line-height:1.6}[data-aqvero-sponsored-amazon] .aqvero-sponsored-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:15px}[data-aqvero-sponsored-amazon] .aqvero-sponsored-card{display:flex;flex-direction:column;align-items:flex-start;gap:8px;min-width:0;padding:15px;border:1px solid #3a506c;border-radius:13px;background:#0e192b}[data-aqvero-sponsored-amazon] .aqvero-sponsored-label{font-size:9px;font-weight:800;letter-spacing:1px;color:#7cebd0}[data-aqvero-sponsored-amazon] h3{font-size:16px;margin:0}[data-aqvero-sponsored-amazon] .aqvero-sponsored-card p{font-size:12px;line-height:1.55;color:#b8c5d9;margin:0}[data-aqvero-sponsored-amazon] .aqvero-sponsored-card a{display:inline-flex;margin-top:auto;padding:9px 12px;border-radius:8px;background:#7cebd0;color:#071a22;text-decoration:none;font-size:11px;font-weight:800}[data-aqvero-sponsored-amazon] .aqvero-sponsored-card a:focus-visible{outline:2px solid #fff;outline-offset:3px}[data-aqvero-sponsored-amazon] .aqvero-sponsored-card small{font-size:9px;line-height:1.4;color:#9eabc2}@media(max-width:600px){[data-aqvero-sponsored-amazon]{margin:20px 14px;padding:15px}[data-aqvero-sponsored-amazon] .aqvero-sponsored-grid{grid-template-columns:1fr}}';
  section.prepend(style);
  anchor.insertAdjacentElement('afterend', section);
})();
