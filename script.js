const menuButton = document.querySelector('.menu-toggle');
const nav = document.querySelector('.nav');
if (menuButton && nav) {
  menuButton.addEventListener('click', () => {
    const isOpen = nav.classList.toggle('open');
    menuButton.setAttribute('aria-expanded', String(isOpen));
  });
  nav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
    nav.classList.remove('open');
    menuButton.setAttribute('aria-expanded', 'false');
  }));
}
const year = document.querySelector('#year');
if (year) year.textContent = new Date().getFullYear();

// AQVERO X PWA installation entry point.
// The manifest keeps one stable app identity (id: "/"). Browsers update an
// installed PWA from that identity; the website must not offer a second install
// when the browser already considers it installed.
(() => {
  // AQVERO X X is a browser website only; never offer PWA installation there.
  if (location.hostname === 'aqvero---an-all-in-one-digital-platform.pages.dev') return;
  const nav = document.querySelector('.nav');
  if (!nav || nav.querySelector('[data-aqvero-install]')) return;

  const isStandalone = window.matchMedia('(display-mode: standalone)').matches
    || window.navigator.standalone === true;
  if (isStandalone) return;

  let installPrompt = null;
  const installButton = document.createElement('button');
  installButton.type = 'button';
  installButton.textContent = 'Install AQVERO X';
  installButton.hidden = true;
  installButton.setAttribute('data-aqvero-install', '');
  installButton.setAttribute('aria-label', 'Install AQVERO X on this device');
  installButton.style.cssText = 'font:inherit;color:inherit;background:transparent;border:1px solid currentColor;border-radius:999px;padding:8px 12px;cursor:pointer;margin:4px 0';
  nav.appendChild(installButton);

  // Only show the install action when the browser explicitly says installation
  // is available. Installed PWAs normally do not receive this event, preventing
  // the website from presenting a duplicate-install path.
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installPrompt = event;
    installButton.hidden = false;
  });

  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    installButton.hidden = true;
    installButton.disabled = true;
  });

  installButton.addEventListener('click', async () => {
    if (!installPrompt) {
      installButton.hidden = true;
      return;
    }
    const promptEvent = installPrompt;
    installPrompt = null;
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    if (choice && choice.outcome === 'accepted') installButton.hidden = true;
  });
})();


// AQVERO X site-wide search: HTML-first control, enhanced with live page results.
(() => {
  const pages = [{"title":"AQVERO X Command Center","path":"/command-center/","category":"Pages"},{"title":"Mini-App Creator","path":"/creator-studio/","category":"Tools"},{"title":"Auction","path":"/games/cricket-auction/auction/","category":"Games"},{"title":"Cricket Auction","path":"/games/cricket-auction/","category":"Games"},{"title":"Games","path":"/games/","category":"Games"},{"title":"History","path":"/games/cricket-auction/history/","category":"Games"},{"title":"Leaderboard","path":"/games/cricket-auction/leaderboard/","category":"Games"},{"title":"Lobby","path":"/games/cricket-auction/lobby/","category":"Games"},{"title":"Minesweeper","path":"/games/minesweeper/","category":"Games"},{"title":"Multiplayer","path":"/games/cricket-auction/multiplayer/","category":"Games"},{"title":"Play","path":"/games/play/","category":"Games"},{"title":"Players","path":"/games/cricket-auction/players/","category":"Games"},{"title":"Points","path":"/games/cricket-auction/points/","category":"Games"},{"title":"Public Rooms","path":"/games/cricket-auction/public-rooms/","category":"Games"},{"title":"Results","path":"/games/cricket-auction/results/","category":"Games"},{"title":"Rulebook","path":"/games/cricket-auction/rulebook/","category":"Games"},{"title":"Setup","path":"/games/cricket-auction/setup/","category":"Games"},{"title":"About","path":"/about.html","category":"Pages"},{"title":"Account","path":"/account/","category":"Pages"},{"title":"AQVERO X Home","path":"/","category":"Pages"},{"title":"India Tools","path":"/india/","category":"Pages"},{"title":"United States Tools","path":"/united-states/","category":"Pages"},{"title":"Website Monetization Guide","path":"/website-monetization/","category":"Pages"},{"title":"Deals & Buying Guides","path":"/deals/","category":"Shopping"},{"title":"Contact","path":"/contact.html","category":"Pages"},{"title":"FAQ","path":"/faq.html","category":"Pages"},{"title":"Privacy Policy","path":"/privacy-policy.html","category":"Pages"},{"title":"Terms","path":"/terms.html","category":"Pages"},{"title":"What's New","path":"/whats-new.html","category":"Pages"},{"title":"Age Calculator","path":"/tools/age-calculator/","category":"Tools"},{"title":"Before You Share","path":"/tools/before-you-share/","category":"Tools"},{"title":"Business Suite","path":"/tools/business-suite/","category":"Tools"},{"title":"Finance Master","path":"/tools/finance-master/","category":"Tools"},{"title":"Global Money Toolkit","path":"/tools/global-money-toolkit/","category":"Tools"},{"title":"Password Generator","path":"/tools/password-generator/","category":"Tools"},{"title":"PDF Suite","path":"/tools/pdf-suite/","category":"Tools"},{"title":"Price Tracker","path":"/tools/price-tracker/","category":"Tools"},{"title":"QR Generator","path":"/tools/qr-generator/","category":"Tools"},{"title":"Resume Builder","path":"/tools/resume-builder/","category":"Tools"},{"title":"SEO Toolkit","path":"/tools/seo-toolkit/","category":"Tools"},{"title":"Social Media Manager","path":"/tools/social-media-manager/","category":"Tools"},{"title":"Student Toolkit","path":"/tools/student-toolkit/","category":"Tools"},{"title":"Tax Calculator","path":"/tools/tax-calculator/","category":"Tools"},{"title":"Text Case Converter","path":"/tools/text-case-converter/","category":"Tools"},{"title":"Tools","path":"/tools/","category":"Tools"},{"title":"Translator","path":"/tools/translator/","category":"Tools"},{"title":"Unit Converter","path":"/tools/unit-converter/","category":"Tools"},{"title":"AI Shorts Studio","path":"/tools/ai-shorts-studio/","category":"Tools"},{"title":"Creative Studio","path":"/tools/creative-studio/","category":"Tools"},{"title":"Crypto Profitability","path":"/tools/crypto-profitability/","category":"Tools"},{"title":"Everyday Tools","path":"/tools/everyday/","category":"Tools"},{"title":"Files & Documents","path":"/tools/files/","category":"Tools"},{"title":"Image Master","path":"/tools/image-master/","category":"Tools"},{"title":"Media Tools","path":"/tools/media/","category":"Tools"},{"title":"Privacy Tools","path":"/tools/privacy/","category":"Tools"},{"title":"Restaurant Menu Maker","path":"/tools/restaurant-menu-maker/","category":"Tools"},{"title":"Scientific Calculator","path":"/tools/scientific-calculator/","category":"Tools"},{"title":"Shopping & Career","path":"/tools/shopping-career/","category":"Tools"},{"title":"Student Widget","path":"/tools/student-widget/","category":"Tools"},{"title":"Student Resources","path":"/tools/students/","category":"Tools"},{"title":"Business Tools","path":"/tools/business/","category":"Tools"},{"title":"Finance Tools","path":"/tools/finance/","category":"Tools"},{"title":"Image Tools","path":"/tools/images/","category":"Tools"},{"title":"Neon Drift","path":"/games/neon-drift/","category":"Games"},{"title":"Prism Break","path":"/games/prism-break/","category":"Games"},{"title":"Instagram Downloader","path":"/tools/instagram-downloader/","category":"Tools"},{"title":"Universal Converter","path":"/tools/universal-converter/","category":"Tools"},{"title":"Word Counter","path":"/tools/word-counter/","category":"Tools"}];
  const header = document.querySelector('.site-header');
  if (!header) return;
  let wrap = header.querySelector('[data-aqvero-search]');
  if (!wrap) {
    wrap = document.createElement('div');
    wrap.dataset.aqveroSearch = '';
    wrap.innerHTML = '<button type="button" data-aqvero-search-toggle aria-label="Open AQVERO X search" aria-expanded="false">⌕ Search</button><div data-aqvero-search-panel hidden><input type="search" data-aqvero-search-input placeholder="Search tools, games, calculators…" aria-label="Search AQVERO X" autocomplete="off"><div data-aqvero-search-results></div></div>';
    const nav = header.querySelector('.nav');
    header.insertBefore(wrap, nav || null);
  }
  const toggle=wrap.querySelector('[data-aqvero-search-toggle]');
  const panel=wrap.querySelector('[data-aqvero-search-panel]');
  const input=wrap.querySelector('[data-aqvero-search-input]');
  const results=wrap.querySelector('[data-aqvero-search-results]');
  if(!toggle||!panel||!input||!results||toggle.dataset.ready)return;
  toggle.dataset.ready='1';
  wrap.style.cssText='position:relative;display:flex;align-items:center;margin-left:auto;margin-right:10px;flex:0 0 auto;z-index:30';
  toggle.style.cssText='display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:42px;padding:0 15px;border:1px solid rgba(109,224,210,.48);border-radius:13px;background:linear-gradient(145deg,#17243a,#111b30);color:#eaf7ff;font:600 14px system-ui,sans-serif;cursor:pointer;white-space:nowrap;box-shadow:inset 0 1px 0 #ffffff12';
  panel.style.cssText='position:absolute;top:calc(100% + 10px);right:0;width:min(88vw,380px);padding:10px;border:1px solid #53617d;border-radius:13px;background:#10182a;box-shadow:0 14px 35px #000b';
  input.style.cssText='width:100%;padding:12px;border:1px solid #53617d;border-radius:9px;background:#0b1220;color:#fff;font:14px system-ui,sans-serif';
  results.style.cssText='max-height:55vh;overflow:auto;margin-top:7px';
  function render(){
    const q=input.value.trim().toLowerCase();results.replaceChildren();
    if(!q){const hint=document.createElement('p');hint.textContent='Find any AQVERO X tool, game or page.';hint.style.cssText='padding:10px;color:#aab5ca;font-size:13px;margin:0';results.append(hint);return;}
    const matches=pages.filter(p=>(p.title+' '+p.category+' '+p.path.replaceAll('/',' ')).toLowerCase().includes(q)).slice(0,15);
    if(!matches.length){const empty=document.createElement('p');empty.textContent='No matching AQVERO X pages found.';empty.style.cssText='padding:10px;color:#aab5ca;font-size:13px;margin:0';results.append(empty);return;}
    matches.forEach(p=>{const a=document.createElement('a');a.href=p.path;a.style.cssText='display:block;padding:11px 10px;border-radius:8px;color:#eef4ff;text-decoration:none;font-size:13px';const name=document.createElement('strong');name.textContent=p.title;const meta=document.createElement('small');meta.textContent=' · '+p.category;meta.style.color='#9eabc3';a.append(name,meta);results.append(a);});
  }
  function close(){panel.hidden=true;toggle.setAttribute('aria-expanded','false');}
  toggle.addEventListener('click',()=>{const opening=panel.hidden;panel.hidden=!opening;toggle.setAttribute('aria-expanded',String(opening));if(opening){render();input.focus();}});
  input.addEventListener('input',render);
  input.addEventListener('keydown',e=>{if(e.key==='Escape'){close();input.value='';}if(e.key==='Enter'){const first=results.querySelector('a');if(first)location.href=first.href;}});
  document.addEventListener('click',e=>{if(!wrap.contains(e.target))close();});
})();
