/* ============================================================
   sw.js — Service Worker pour YORI v1
   ============================================================ */
const CORE_CACHE = 'yori-v1.17-core';
const FONT_CACHE = 'yori-v1-fonts';

const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/style.css',
  '/cards.css',
  '/duel.css',
  '/story.css',
  '/main.js',
  '/screens.js',
  '/cards.js',
  '/duel.js',
  '/story.js',
  '/progression.js',
  '/opponents.js',
  '/icons.js',
  '/audio.js',
  '/particles.js',
  '/pwa.js',
  '/manifest.webmanifest',
  '/src/assets/audio/tracks.json',
  '/src/assets/audio/sfx/tick.mp3',
  '/src/assets/audio/sfx/tap.mp3',
  '/src/assets/audio/sfx/whoosh.mp3',
  '/src/assets/audio/sfx/bell.mp3',
  '/src/assets/audio/sfx/summon.mp3',
  '/src/assets/audio/sfx/ascension.mp3',
  '/src/assets/audio/sfx/burn.mp3',
  '/src/assets/audio/sfx/ice.mp3',
  '/src/assets/audio/sfx/seal.mp3',
  '/src/assets/audio/sfx/regen.mp3',
  '/src/assets/audio/sfx/hit.mp3',
  '/src/assets/audio/sfx/crit.mp3',
  '/src/assets/audio/sfx/shifumi_beat.mp3',
  '/src/assets/audio/sfx/shifumi_final.mp3',
  '/src/assets/audio/sfx/destroy.mp3',
  '/src/assets/audio/sfx/shuffle.mp3',
  '/icon.svg',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/pwa-maskable-512x512.png',
  '/apple-touch-icon.png',
  '/src/assets/images/portrait_renji_human_1796640307788.jpg',
  '/src/assets/images/portrait_sora_human_1796640308878.jpg',
  '/src/assets/images/portrait_sextus_human_1796640308802.jpg',
  '/src/assets/images/portrait_aoi_human_1796640310095.jpg',
  '/src/assets/images/portrait_tetsuo_human_1796640309631.jpg',
  '/src/assets/images/portrait_euclide_human_1796640309865.jpg',
  '/src/assets/images/portrait_kage_1796637812688.jpg',
  '/src/assets/images/portrait_kenji_1796637813355.jpg',
  '/src/assets/images/portrait_hypatie_1796637813796.jpg',
  '/src/assets/images/portrait_yori_1796637812433.jpg',
  '/src/assets/images/story_ch1_gods_1796719903870.jpg',
  '/src/assets/images/story_ch1_discovery_1796719904360.jpg',
  '/src/assets/images/story_ch1_chaos_1796719904276.jpg',
  '/src/assets/images/story_ch1_naru_1796719904472.jpg',
  '/src/assets/images/story_ch1_pact_1796719904441.jpg',
  '/src/assets/images/naru_fairy_portrait_1796719905090.jpg',
  '/src/assets/images/story_ch2_map_1796722818989.jpg',
  '/src/assets/images/story_ch2_temple_1796722820204.jpg',
  '/src/assets/images/story_ch2_duel_1796722820485.jpg',
  '/src/assets/images/story_ch2_imbu_1796722821036.jpg',
  '/src/assets/images/imbu_sacred_seal_1796722821007.jpg'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CORE_CACHE)
      .then(cache => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(key => key !== CORE_CACHE && key !== FONT_CACHE)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if(request.method !== 'GET') return;

  const url = new URL(request.url);

  // Navigation requests: network-first, fallback to precached index.html offline
  if(request.mode === 'navigate'){
    event.respondWith(
      fetch(request)
        .then(res => {
          if(res && res.ok){
            const copy = res.clone();
            caches.open(CORE_CACHE).then(cache => cache.put('/index.html', copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match('/index.html'))
    );
    return;
  }

  // Google Fonts: cache-first / stale-while-revalidate
  if(url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com'){
    event.respondWith(
      caches.open(FONT_CACHE).then(cache =>
        cache.match(request).then(cached => {
          const networkFetch = fetch(request).then(res => {
            if(res && res.ok) cache.put(request, res.clone());
            return res;
          }).catch(() => cached);
          return cached || networkFetch;
        })
      )
    );
    return;
  }

  // Same-origin assets: network-first for code/styles/data, cache-first for static media
  if(url.origin === self.location.origin){
    const isMedia = /\.(?:png|jpe?g|webp|svg|ico|woff2?|mp3|wav|ogg|m4a|webm)$/i.test(url.pathname);
    if(isMedia){
      event.respondWith(
        caches.open(CORE_CACHE).then(cache =>
          cache.match(request).then(cached => {
            const networkFetch = fetch(request).then(res => {
              if(res && res.ok) cache.put(request, res.clone());
              return res;
            }).catch(() => cached);
            return cached || networkFetch;
          })
        )
      );
      return;
    }
    event.respondWith(
      fetch(request)
        .then(res => {
          if(res && res.ok){
            const copy = res.clone();
            caches.open(CORE_CACHE).then(cache => cache.put(request, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(request))
    );
  }
});
