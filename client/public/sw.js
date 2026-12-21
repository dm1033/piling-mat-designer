// Retire the previous offline shell. Stale builds must not show old issue claims
// or persist URLs containing payment session identifiers.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith("bre470-pwa-")).map(k => caches.delete(k)));
    await self.clients.claim();
    await self.registration.unregister();
  })());
});
