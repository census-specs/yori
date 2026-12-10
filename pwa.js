/* ============================================================
   pwa.js — Enregistrement Service Worker & Installation PWA
   ============================================================ */
let deferredPrompt = null;

function isStandaloneMode(){
  return window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function isIosSafari(){
  const ua = navigator.userAgent || '';
  const isIos = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isWebkit = /WebKit/i.test(ua);
  const isCriOS = /CriOS|FxiOS|EdgiOS/i.test(ua);
  return isIos && isWebkit && !isCriOS;
}

function updateInstallVisibility(){
  const btn = document.querySelector('#pwaInstallBtn');
  if(!btn) return;
  if(isStandaloneMode()){
    btn.classList.add('hidden');
    return;
  }
  const canShow = Boolean(deferredPrompt) || isIosSafari();
  btn.classList.toggle('hidden', !canShow);
}

export function initPWA(){
  const installBtn = document.querySelector('#pwaInstallBtn');
  const iosModal = document.querySelector('#pwaIosModal');
  const iosClose = document.querySelector('#pwaIosClose');

  if('serviceWorker' in navigator){
    const hadController = Boolean(navigator.serviceWorker.controller);
    let swReloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if(!hadController || swReloaded) return;
      swReloaded = true;
      window.location.reload();
    });
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js')
        .then(reg => reg.update().catch(() => {}))
        .catch(() => {});
    });
  }

  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferredPrompt = e;
    updateInstallVisibility();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    updateInstallVisibility();
  });

  installBtn?.addEventListener('click', async () => {
    if(deferredPrompt){
      deferredPrompt.prompt();
      try{
        await deferredPrompt.userChoice;
      } catch(_e){}
      deferredPrompt = null;
      updateInstallVisibility();
      return;
    }
    if(isIosSafari() && iosModal){
      iosModal.classList.add('open');
      iosModal.setAttribute('aria-hidden', 'false');
    }
  });

  const closeIosModal = () => {
    if(!iosModal) return;
    iosModal.classList.remove('open');
    iosModal.setAttribute('aria-hidden', 'true');
  };

  iosClose?.addEventListener('click', closeIosModal);
  iosModal?.addEventListener('click', e => {
    if(e.target === iosModal) closeIosModal();
  });

  updateInstallVisibility();
}
