// Replace a cached preview worker without closing tabs or touching local chart data.
self.addEventListener('install', (event) => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', (event) => {
  event.waitUntil(self.registration.unregister());
});
