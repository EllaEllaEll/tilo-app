const VERSION = '1.2.1';
const PREFIX = `tilo:${self.registration.scope}:`;
const CACHE = PREFIX + VERSION;
const FILES = ['./','index.html','styles.css','manifest.json','js/app.js','js/food.js','js/calc.js','js/views.js','js/db.js','js/backup.js','js/validate.js','js/schema.js','icons/icon-180.png','icons/icon-192.png','icons/icon-512.png'];
const URLS = new Set(FILES.map(f => new URL(f, self.registration.scope).href));
// Повний набір файлів однієї версії, повз HTTP-кеш. Без skipWaiting.
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'reload'}))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(
  keys.filter(k => (k.startsWith(PREFIX) && k !== CACHE) || k === 'tilo-v1').map(k => caches.delete(k))))));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  url.search = url.hash = '';
  if (e.request.method !== 'GET' || !URLS.has(url.href)) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(url.href)).then(hit => hit || fetch(e.request)));
});
