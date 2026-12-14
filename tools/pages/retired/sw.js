// Replace a cached preview worker without closing tabs or touching local chart data.
// Purge only preview-scoped caches (newver-* runtime caches and the /newver/ precache)
// so retiring the nested preview frees shared origin Cache Storage quota.
self.addEventListener('install', (event) => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const scope = self.registration?.scope ?? '';
        const normalizedScope = scope && !scope.endsWith('/') ? `${scope}/` : scope;
        if (typeof caches !== 'undefined') {
          const keys = await caches.keys();
          await Promise.all(
            keys
              .filter(
                (name) =>
                  name.startsWith('newver-') ||
                  (normalizedScope.endsWith('/newver/') &&
                    name.startsWith('workbox-precache') &&
                    name.endsWith(normalizedScope)),
              )
              .map((name) => caches.delete(name).catch(() => false)),
          );
        }
      } catch {
        // Never block worker unregistration on Cache Storage errors.
      }
      await self.registration.unregister();
    })(),
  );
});
