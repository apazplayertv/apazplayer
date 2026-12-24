// Minimal network-first Service Worker for ApazPlayer VIP PWA installability.
// Does not cache API responses or stale Next.js chunks so updates are always live.
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", () => {
  // Pass through directly to network
});
