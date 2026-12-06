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
