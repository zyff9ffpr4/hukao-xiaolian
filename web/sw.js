/* 护考小练 · 离线缓存  PolyForm-Noncommercial-1.0.0
 * 打开过一次后，页面和题库存在手机里，没网也能刷题。
 * 发布新版本时把 VERSION 改一下，手机会自动换成新文件。
 */
var VERSION = 'hkxl-0.1.0';
var SHELL = [
  './', 'index.html', 'config.js', 'css/app.css', 'manifest.webmanifest',
  'js/core/dates.js', 'js/core/grading.js', 'js/core/review.js', 'js/core/exam.js',
  'js/core/select.js', 'js/core/validate.js', 'js/core/store.js', 'js/app.js',
  'data/questions.json', 'data/questions.js', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png'
];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  var isBank = /\/data\/questions\.(json|js)$/.test(new URL(req.url).pathname);
  if (isBank || req.mode === 'navigate') {
    // 题库和页面：有网先取最新的，没网用缓存
    e.respondWith(fetch(req).then(function (res) {
      var copy = res.clone();
      if (res.ok) caches.open(VERSION).then(function (c) { c.put(req, copy); });
      return res;
    }).catch(function () {
      return caches.match(req, { ignoreSearch: true }).then(function (r) { return r || caches.match('index.html'); });
    }));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(function (hit) {
    return hit || fetch(req).then(function (res) {
      var copy = res.clone();
      if (res.ok) caches.open(VERSION).then(function (c) { c.put(req, copy); });
      return res;
    });
  }));
});
