const CACHE_NAME = 'notes-cache-v2';
const ASSETS = [
  '/',
  '/index.html',
  '/style.css',
  '/app.js',
  '/manifest.json',
  '/icons/favicon-16x16.png',
  '/icons/favicon-32x32.png',
  '/icons/favicon-48x48.png',
  '/icons/favicon-64x64.png',
  '/icons/favicon-128x128.png',
  '/icons/favicon-256x256.png',
  '/icons/favicon-512x512.png'
];

// Событие установки (install) - кэшируем ресурсы
self.addEventListener('install', (event) => {
  console.log('Service Worker: установка...');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('Service Worker: кэш открыт, кэшируем ресурсы');
        return cache.addAll(ASSETS).catch(err => {
          console.error('Service Worker: ошибка кэширования:', err);
          return Promise.resolve();
        });
      })
      .then(() => {
        console.log('Service Worker: установка завершена');
        return self.skipWaiting();
      })
  );
});

// Событие активации (activate) - удаляем старые кэши
self.addEventListener('activate', (event) => {
  console.log('Service Worker: активация...');
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => {
            console.log('Service Worker: удаляем старый кэш:', key);
            return caches.delete(key);
          })
      );
    }).then(() => {
      console.log('Service Worker: активация завершена');
      return self.clients.claim();
    })
  );
});

// Событие fetch - перехватываем сетевые запросы
self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request)
      .then((response) => {
        if (response) {
          return response;
        }
        return fetch(event.request).catch(err => {
          console.error('Service Worker: ошибка сети:', err);
          return new Response('Offline', { status: 503 });
        });
      })
  );
});