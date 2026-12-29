// Gym log service worker: makes the app open and work offline.
// This is a template: scripts/build-sw.ts fills in the version and the list of built
// files and writes the result to dist/sw.js. Don't edit the placeholders.
const VERSION = `gym-log-${__APP_VERSION__}`;
const SHELL = __SHELL__;
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k !== VERSION && k !== 'gym-log-fonts').map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Fonts: cache first, they never change.
  if (FONT_HOSTS.includes(url.hostname)) {
    event.respondWith(
      caches.open('gym-log-fonts').then((cache) =>
        cache.match(req).then(
          (hit) =>
            hit ||
            fetch(req).then((res) => {
              if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
              return res;
            }),
        ),
      ),
    );
    return;
  }

  // The app's own files: answer from the cache at once, refresh it in the background.
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.open(VERSION).then((cache) =>
        cache.match(req, { ignoreSearch: true }).then((hit) => {
          const fresh = fetch(req)
            .then((res) => {
              if (res.ok) cache.put(req, res.clone());
              return res;
            })
            .catch(() => hit || (req.mode === 'navigate' ? cache.match('index.html') : undefined));
          return hit || fresh;
        }),
      ),
    );
  }
});
