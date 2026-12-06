/// <reference lib="webworker" />
import {
  CacheFirst,
  ExpirationPlugin,
  NetworkOnly,
  type PrecacheEntry,
  Serwist,
  type SerwistGlobalConfig,
  StaleWhileRevalidate,
} from "serwist";

/**
 * LEAF's service worker (docs/SPEC.md > Installable PWA), bundled by src/app/serwist/[path]/route.ts.
 * It keeps the app shell only: the offline page, CSS, icons, and the hashed JS, CSS and font files pages load.
 * Pages themselves always come from the network (they carry student data, or are sign-in pages); when the
 * network is down a student page shows /offline instead. Server actions and page data (RSC) requests are not
 * touched at all, so no answer, name or form is ever cached here. Answers wait in IndexedDB (drafts.ts).
 */

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}
declare const self: ServiceWorkerGlobalScope;

const DAY = 24 * 60 * 60;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  disableDevLogs: true,
  runtimeCaching: [
    {
      // Next's build output: file names carry a content hash, so a cached copy is never stale.
      matcher: ({ url, sameOrigin, request }) =>
        sameOrigin && request.method === "GET" && url.pathname.startsWith("/_next/static/"),
      handler: new CacheFirst({
        cacheName: "leaf-static",
        plugins: [new ExpirationPlugin({ maxEntries: 300, maxAgeSeconds: 60 * DAY })],
      }),
    },
    {
      // Material Symbols: the font file never changes for a given URL.
      matcher: ({ url }) => url.origin === "https://fonts.gstatic.com",
      handler: new CacheFirst({
        cacheName: "leaf-font-files",
        plugins: [new ExpirationPlugin({ maxEntries: 8, maxAgeSeconds: 365 * DAY })],
      }),
    },
    {
      matcher: ({ url }) => url.origin === "https://fonts.googleapis.com",
      handler: new StaleWhileRevalidate({
        cacheName: "leaf-font-css",
        plugins: [new ExpirationPlugin({ maxEntries: 4 })],
      }),
    },
    {
      // Pages: network only, never stored. Offline, students get /offline (below); the SAO gets the browser's own.
      matcher: ({ request }) => request.mode === "navigate",
      handler: new NetworkOnly(),
    },
  ],
  fallbacks: {
    entries: [
      {
        url: "/offline",
        matcher: ({ request }) =>
          request.destination === "document" && !new URL(request.url).pathname.startsWith("/admin"),
      },
    ],
  },
});

serwist.addEventListeners();

// ---- Reminders (docs/plans/notifications.md) -------------------------------------------------------------------
// A push carries its own text (src/modules/notifications/push.ts), so nothing is fetched or cached for it.

type PushPayload = { title?: string; body?: string; link?: string; tag?: string };

/** Only LEAF's own pages, so a push can never open somewhere else. */
const safeLink = (link: unknown) => (typeof link === "string" && /^\/[a-z/]*$/.test(link) ? link : "/forms");

self.addEventListener("push", (event) => {
  let data: PushPayload = {};
  try {
    data = (event.data?.json() as PushPayload) ?? {};
  } catch {
    data = { body: event.data?.text() };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "LEAF", {
      body: data.body || "",
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: data.tag || "leaf",
      data: { link: safeLink(data.link) },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const link = safeLink((event.notification.data as { link?: string } | null)?.link);
  event.waitUntil(
    (async () => {
      const open = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of open) {
        if (new URL(client.url).origin === self.location.origin && "focus" in client) {
          await client.focus();
          if ("navigate" in client) await (client as WindowClient).navigate(link);
          return;
        }
      }
      await self.clients.openWindow(link);
    })(),
  );
});
