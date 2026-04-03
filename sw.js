const CACHE_NAME = 'notes-cache-v1';
const ASSETS = [
  '/',
  '/index.html',
  '/style.css',
  '/app.js'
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
          // Игнорируем ошибки - некоторые ресурсы могут не загрузиться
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
          console.log('Service Worker: найдено в кэше:', event.request.url);
          return response;
        }
        console.log('Service Worker: запрос в сеть:', event.request.url);
        return fetch(event.request).catch(err => {
          console.error('Service Worker: ошибка сети:', err);
          // Если сеть недоступна, возвращаем пустой ответ
          return new Response('Offline', { status: 503 });
        });
      })
  );
});