// Gym log service worker: makes the app open and work offline.
// VERSION is stamped by the release workflow (.github/workflows/release.yml) on every
// release, e.g. 'gym-log-v1.4.2'. Leave the placeholder below as it is.
const VERSION = 'gym-log-dev';
const SHELL = [
  './',
  'index.html',
  'css/base.css',
  'css/components.css',
  'js/features/train/train.css',
  'js/features/history/history.css',
  'js/features/programs/programs.css',
  'js/features/exercises/exercises.css',
  'js/features/backup/backup.css',
  'js/features/timer/timer.css',
  'js/app.js',
  'js/shared/data.js',
  'js/shared/format.js',
  'js/shared/upgrade.js',
  'js/shared/seed.js',
  'js/shared/store.js',
  'js/shared/dom.js',
  'js/features/train/index.js',
  'js/features/train/train.js',
  'js/features/train/session.js',
  'js/features/history/index.js',
  'js/features/history/history.js',
  'js/features/programs/index.js',
  'js/features/programs/programs.js',
  'js/features/exercises/index.js',
  'js/features/exercises/exercises.js',
  'js/features/exercises/alternatives.js',
  'js/features/backup/index.js',
  'js/features/backup/backup.js',
  'js/features/backup/backup-file.js',
  'js/features/updates/index.js',
  'js/features/updates/updates.js',
  'js/features/timer/index.js',
  'js/features/timer/timer.js',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png'
];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== 'gym-log-fonts').map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Fonts: cache first, they never change.
  if (FONT_HOSTS.includes(url.hostname)) {
    event.respondWith(
      caches.open('gym-log-fonts').then(cache =>
        cache.match(req).then(hit => hit || fetch(req).then(res => {
          if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
          return res;
        }))
      )
    );
    return;
  }

  // The app's own files: answer from the cache at once, refresh it in the background.
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.open(VERSION).then(cache =>
        cache.match(req, { ignoreSearch: true }).then(hit => {
          const fresh = fetch(req).then(res => {
            if (res.ok) cache.put(req, res.clone());
            return res;
          }).catch(() => hit || (req.mode === 'navigate' ? cache.match('index.html') : undefined));
          return hit || fresh;
        })
      )
    );
  }
});
