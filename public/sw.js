/** Switch It conservative PWA service worker — offline fallback only. */

/** Bump when branding PNGs change — launch splash uses rounded app icon. */
const CACHE_VERSION = "switch-it-pwa-v12";

/** Narrow allowlist — no authenticated or third-party resources. */
const PRECACHE_URLS = [
  "/offline",
  "/branding/switch-it-logo.png",
  "/branding/switch-it-launch-mark.png",
  "/apple-touch-icon.png",
  "/pwa/icon-192.png",
  "/pwa/icon-512.png",
  "/pwa/icon-maskable-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) =>
                key.startsWith("switch-it-pwa-") && key !== CACHE_VERSION,
            )
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

function isSameOrigin(url) {
  return url.origin === self.location.origin;
}

function isPrecacheCandidate(pathname) {
  return (
    pathname === "/offline" ||
    pathname === "/branding/switch-it-logo.png" ||
    pathname === "/branding/switch-it-launch-mark.png" ||
    pathname === "/apple-touch-icon.png" ||
    pathname === "/pwa/icon-192.png" ||
    pathname === "/pwa/icon-512.png" ||
    pathname === "/pwa/icon-maskable-512.png"
  );
}

function isNextBuildAsset(pathname) {
  return pathname.startsWith("/_next/");
}

function isAppRouterFlightRequest(request) {
  return (
    request.headers.get("RSC") === "1" ||
    request.headers.get("Next-Router-Prefetch") != null ||
    request.headers.get("Next-Router-State-Tree") != null ||
    request.headers.get("Next-Url") != null
  );
}

self.addEventListener("fetch", (event) => {
  const { request } = event;

  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);

  if (!isSameOrigin(url)) {
    return;
  }

  // Never intercept hashed Next assets or RSC/flight fetches. Mixing an old
  // SW-controlled page with a new deploy's chunks is a fatal client crash.
  if (isNextBuildAsset(url.pathname) || isAppRouterFlightRequest(request)) {
    return;
  }

  if (url.pathname.startsWith("/api/")) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const offline = await caches.match("/offline");
        if (offline) {
          return offline;
        }
        return Response.error();
      }),
    );
    return;
  }

  if (request.destination === "document") {
    return;
  }

  if (isPrecacheCandidate(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => cached ?? fetch(request)),
    );
  }
});

/* ---------------------------------------------------------------------------
 * Web Push: handoff notifications (send-handoff-push → push service → here).
 * The payload is { title, body, data: { type, claimId, spotId, recipientRole } }.
 * Every push shows a notification: browsers revoke push for sites that don't.
 * ------------------------------------------------------------------------- */

const PUSH_MESSAGE_SOURCE = "switch-it-push";

function readPushMessage(event) {
  try {
    const parsed = event.data ? event.data.json() : null;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function pathForPushData(data) {
  return data && data.recipientRole === "publisher" ? "/spots/new" : "/map";
}

async function appWindows() {
  const all = await self.clients.matchAll({
    type: "window",
    includeUncontrolled: true,
  });
  return all.filter((client) => {
    try {
      return new URL(client.url).origin === self.location.origin;
    } catch {
      return false;
    }
  });
}

self.addEventListener("push", (event) => {
  const message = readPushMessage(event);
  const data =
    message.data && typeof message.data === "object" ? message.data : {};
  const title =
    typeof message.title === "string" && message.title
      ? message.title
      : "Switch It";
  const body = typeof message.body === "string" ? message.body : "";

  event.waitUntil(
    (async () => {
      await self.registration.showNotification(title, {
        body,
        icon: "/pwa/icon-192.png",
        lang: "he",
        dir: "rtl",
        // One notification per handoff; a newer one replaces it.
        tag:
          typeof data.claimId === "string" && data.claimId
            ? `handoff-${data.claimId}`
            : "switch-it",
        renotify: true,
        data,
      });
      for (const client of await appWindows()) {
        client.postMessage({ source: PUSH_MESSAGE_SOURCE, kind: "received", data });
      }
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const data = event.notification.data || {};

  event.waitUntil(
    (async () => {
      const windows = await appWindows();
      const target = windows.find((client) => client.focused) || windows[0];
      if (target) {
        await target.focus();
        target.postMessage({ source: PUSH_MESSAGE_SOURCE, kind: "clicked", data });
        return;
      }
      await self.clients.openWindow(pathForPushData(data));
    })(),
  );
});
