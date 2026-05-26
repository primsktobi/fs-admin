const CACHE_NAME = "charlyadmin-v1";

const ASSETS = [
    "./index.html",
    "./manifest.json",
    "https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=DM+Sans:wght@300;400;500&display=swap"
];

// ===== INSTALL =====
self.addEventListener("install", (e) => {
    e.waitUntil(
        caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
    );
    self.skipWaiting();
});

// ===== ACTIVATE =====
self.addEventListener("activate", (e) => {
    e.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(
                keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
            )
        )
    );
    self.clients.claim();
});

// ===== FETCH =====
self.addEventListener("fetch", (e) => {
    if (
        e.request.url.includes("firestore.googleapis.com") ||
        e.request.url.includes("firebase") ||
        e.request.url.includes("gstatic.com/firebasejs")
    ) return;

    e.respondWith(
        fetch(e.request)
            .then((response) => {
                const clone = response.clone();
                caches.open(CACHE_NAME).then((cache) => cache.put(e.request, clone));
                return response;
            })
            .catch(() =>
                caches.match(e.request).then((cached) => cached || caches.match("./index.html"))
            )
    );
});

// ===== NOTIFICATION PUSH (app fermée) =====
self.addEventListener("push", (e) => {
    let data = { title: "CharlyAdmin", body: "Nouvelle inscription !", icon: "./icons/icon-192.png" };

    if (e.data) {
        try { data = { ...data, ...e.data.json() }; } catch {}
    }

    e.waitUntil(
        self.registration.showNotification(data.title, {
            body: data.body,
            icon: data.icon || "./icons/icon-192.png",
            badge: "./icons/icon-72.png",
            vibrate: [200, 100, 200],
            tag: "nouvelle-inscription",
            renotify: true,
            data: { url: "./" }
        })
    );
});

// ===== CLIC SUR NOTIFICATION =====
self.addEventListener("notificationclick", (e) => {
    e.notification.close();
    e.waitUntil(
        clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
            for (const client of clientList) {
                if (client.url.includes(self.location.origin) && "focus" in client) {
                    return client.focus();
                }
            }
            if (clients.openWindow) return clients.openWindow("./");
        })
    );
});