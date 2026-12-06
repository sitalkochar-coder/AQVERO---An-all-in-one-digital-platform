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

// AQVERO PWA installation entry point.
(() => {
  const nav = document.querySelector('.nav');
  if (!nav || nav.querySelector('[data-aqvero-install]')) return;

  let installPrompt = null;
  const installButton = document.createElement('button');
  installButton.type = 'button';
  installButton.textContent = 'Install AQVERO';
  installButton.setAttribute('data-aqvero-install', '');
  installButton.setAttribute('aria-label', 'Install AQVERO on this device');
  installButton.style.cssText = 'font:inherit;color:inherit;background:transparent;border:1px solid currentColor;border-radius:999px;padding:8px 12px;cursor:pointer;margin:4px 0';
  nav.appendChild(installButton);

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installPrompt = event;
    installButton.hidden = false;
  });

  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    installButton.textContent = 'AQVERO Installed';
    installButton.disabled = true;
  });

  installButton.addEventListener('click', async () => {
    if (installPrompt) {
      installPrompt.prompt();
      await installPrompt.userChoice;
      installPrompt = null;
      return;
    }
    const isAndroid = /Android/i.test(navigator.userAgent);
    const isChrome = /Chrome/i.test(navigator.userAgent) && !/Edg|OPR/i.test(navigator.userAgent);
    const steps = isAndroid && isChrome
      ? 'In Chrome, open the ⋮ menu and choose “Install app” or “Add to Home screen”.'
      : 'Open AQVERO in your browser menu and choose “Install app” or “Add to Home screen” if available.';
    window.alert(steps);
  });
})();


// AQVERO site-wide search: always-visible search control with a responsive results panel.
(() => {
  const pages = [{"title":"Auction","path":"/games/cricket-auction/auction/","category":"Games"},{"title":"Cricket Auction","path":"/games/cricket-auction/","category":"Games"},{"title":"Games","path":"/games/","category":"Games"},{"title":"History","path":"/games/cricket-auction/history/","category":"Games"},{"title":"Leaderboard","path":"/games/cricket-auction/leaderboard/","category":"Games"},{"title":"Lobby","path":"/games/cricket-auction/lobby/","category":"Games"},{"title":"Minesweeper","path":"/games/minesweeper/","category":"Games"},{"title":"Multiplayer","path":"/games/cricket-auction/multiplayer/","category":"Games"},{"title":"Play","path":"/games/play/","category":"Games"},{"title":"Players","path":"/games/cricket-auction/players/","category":"Games"},{"title":"Points","path":"/games/cricket-auction/points/","category":"Games"},{"title":"Public Rooms","path":"/games/cricket-auction/public-rooms/","category":"Games"},{"title":"Results","path":"/games/cricket-auction/results/","category":"Games"},{"title":"Rulebook","path":"/games/cricket-auction/rulebook/","category":"Games"},{"title":"Setup","path":"/games/cricket-auction/setup/","category":"Games"},{"title":"404","path":"/404.html","category":"Pages"},{"title":"About","path":"/about.html","category":"Pages"},{"title":"Account","path":"/account/","category":"Pages"},{"title":"Affiliate Disclosure","path":"/affiliate-disclosure.html","category":"Pages"},{"title":"AQVERO Home","path":"/","category":"Pages"},{"title":"Contact","path":"/contact.html","category":"Pages"},{"title":"Faq","path":"/faq.html","category":"Pages"},{"title":"Privacy Policy","path":"/privacy-policy.html","category":"Pages"},{"title":"Terms","path":"/terms.html","category":"Pages"},{"title":"Whats New","path":"/whats-new.html","category":"Pages"},{"title":"Age Calculator","path":"/tools/age-calculator/","category":"Tools"},{"title":"Ai Shorts Studio","path":"/tools/ai-shorts-studio/","category":"Tools"},{"title":"Before You Share","path":"/tools/before-you-share/","category":"Tools"},{"title":"Business","path":"/tools/business/","category":"Tools"},{"title":"Business Suite","path":"/tools/business-suite/","category":"Tools"},{"title":"Compound Interest Calculator","path":"/tools/compound-interest-calculator/","category":"Tools"},{"title":"Creative Studio","path":"/tools/creative-studio/","category":"Tools"},{"title":"Crypto Profitability","path":"/tools/crypto-profitability/","category":"Tools"},{"title":"Discount Calculator","path":"/tools/discount-calculator/","category":"Tools"},{"title":"Emi Calculator","path":"/tools/emi-calculator/","category":"Tools"},{"title":"Everyday","path":"/tools/everyday/","category":"Tools"},{"title":"Files","path":"/tools/files/","category":"Tools"},{"title":"Finance","path":"/tools/finance/","category":"Tools"},{"title":"Finance Master","path":"/tools/finance-master/","category":"Tools"},{"title":"Global Money Toolkit","path":"/tools/global-money-toolkit/","category":"Tools"},{"title":"Gst Calculator","path":"/tools/gst-calculator/","category":"Tools"},{"title":"Image Master","path":"/tools/image-master/","category":"Tools"},{"title":"Image Toolkit","path":"/tools/image-toolkit/","category":"Tools"},{"title":"Images","path":"/tools/images/","category":"Tools"},{"title":"Instagram Downloader","path":"/tools/instagram-downloader/","category":"Tools"},{"title":"Media","path":"/tools/media/","category":"Tools"},{"title":"Movie Finder","path":"/tools/movie-finder/","category":"Tools"},{"title":"Password Generator","path":"/tools/password-generator/","category":"Tools"},{"title":"Pdf Suite","path":"/tools/pdf-suite/","category":"Tools"},{"title":"Percentage Calculator","path":"/tools/percentage-calculator/","category":"Tools"},{"title":"Price Tracker","path":"/tools/price-tracker/","category":"Tools"},{"title":"Privacy","path":"/tools/privacy/","category":"Tools"},{"title":"Qr Generator","path":"/tools/qr-generator/","category":"Tools"},{"title":"Restaurant Menu Maker","path":"/tools/restaurant-menu-maker/","category":"Tools"},{"title":"Resume Builder","path":"/tools/resume-builder/","category":"Tools"},{"title":"Scientific Calculator","path":"/tools/scientific-calculator/","category":"Tools"},{"title":"Seo Toolkit","path":"/tools/seo-toolkit/","category":"Tools"},{"title":"Shopping Career","path":"/tools/shopping-career/","category":"Tools"},{"title":"Social Media Manager","path":"/tools/social-media-manager/","category":"Tools"},{"title":"Student Toolkit","path":"/tools/student-toolkit/","category":"Tools"},{"title":"Student Widget","path":"/tools/student-widget/","category":"Tools"},{"title":"Students","path":"/tools/students/","category":"Tools"},{"title":"Tax Calculator","path":"/tools/tax-calculator/","category":"Tools"},{"title":"Text Case Converter","path":"/tools/text-case-converter/","category":"Tools"},{"title":"Tip Calculator","path":"/tools/tip-calculator/","category":"Tools"},{"title":"Tools","path":"/tools/","category":"Tools"},{"title":"Translator","path":"/tools/translator/","category":"Tools"},{"title":"Unit Converter","path":"/tools/unit-converter/","category":"Tools"},{"title":"Universal Converter","path":"/tools/universal-converter/","category":"Tools"},{"title":"Word Counter","path":"/tools/word-counter/","category":"Tools"}];
  const header = document.querySelector('.site-header');
  if (!header || header.querySelector('[data-aqvero-search]')) return;

  const wrap = document.createElement('div');
  wrap.dataset.aqveroSearch = '';
  wrap.style.cssText = 'position:relative;display:flex;align-items:center;margin-left:auto;margin-right:10px;flex:0 0 auto;z-index:20';

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.textContent = '⌕ Search';
  toggle.setAttribute('aria-label','Open AQVERO search');
  toggle.setAttribute('aria-expanded','false');
  toggle.style.cssText = 'padding:9px 13px;border:1px solid #53617d;border-radius:10px;background:#17243a;color:#eef4ff;font:600 13px system-ui,sans-serif;cursor:pointer;white-space:nowrap';

  const panel = document.createElement('div');
  panel.hidden = true;
  panel.style.cssText = 'position:absolute;top:calc(100% + 10px);right:0;width:min(88vw,380px);padding:10px;border:1px solid #53617d;border-radius:13px;background:#10182a;box-shadow:0 14px 35px #000b';

  const input = document.createElement('input');
  input.type = 'search';
  input.placeholder = 'Search tools, games, calculators…';
  input.setAttribute('aria-label','Search AQVERO tools, games and pages');
  input.autocomplete = 'off';
  input.style.cssText = 'width:100%;padding:12px;border:1px solid #53617d;border-radius:9px;background:#0b1220;color:#fff;font:14px system-ui,sans-serif;outline-offset:2px';

  const results = document.createElement('div');
  results.style.cssText = 'max-height:55vh;overflow:auto;margin-top:7px';

  function render() {
    const q = input.value.trim().toLowerCase();
    results.replaceChildren();
    if (!q) {
      const hint = document.createElement('p');
      hint.textContent = 'Find any AQVERO tool, game or page.';
      hint.style.cssText = 'padding:10px;color:#aab5ca;font-size:13px;margin:0';
      results.append(hint);
      return;
    }
    const matches = pages.filter(p => (p.title+' '+p.category+' '+p.path.replaceAll('/',' ')).toLowerCase().includes(q)).slice(0,15);
    if (!matches.length) {
      const empty = document.createElement('p');
      empty.textContent = 'No matching AQVERO pages found.';
      empty.style.cssText = 'padding:10px;color:#aab5ca;font-size:13px;margin:0';
      results.append(empty);
      return;
    }
    matches.forEach(p => {
      const a = document.createElement('a');
      a.href = p.path;
      a.style.cssText = 'display:block;padding:11px 10px;border-radius:8px;color:#eef4ff;text-decoration:none;font-size:13px';
      const name = document.createElement('strong'); name.textContent = p.title;
      const meta = document.createElement('small'); meta.textContent = ' · '+p.category; meta.style.color='#9eabc3';
      a.append(name,meta);
      a.addEventListener('mouseenter',()=>a.style.background='#202d48');
      a.addEventListener('mouseleave',()=>a.style.background='transparent');
      results.append(a);
    });
  }
  function close() { panel.hidden=true; toggle.setAttribute('aria-expanded','false'); }
  toggle.addEventListener('click',() => {
    const opening=panel.hidden;
    panel.hidden=!opening;
    toggle.setAttribute('aria-expanded',String(opening));
    if(opening){render();input.focus();}
  });
  input.addEventListener('input',render);
  input.addEventListener('keydown',e=>{
    if(e.key==='Escape'){close();input.value='';}
    if(e.key==='Enter'){const first=results.querySelector('a');if(first)location.href=first.href;}
  });
  document.addEventListener('click',e=>{if(!wrap.contains(e.target))close();});
  panel.append(input,results);
  wrap.append(toggle,panel);
  const nav=header.querySelector('.nav');
  if(nav) header.insertBefore(wrap,nav); else header.append(wrap);
})();\n