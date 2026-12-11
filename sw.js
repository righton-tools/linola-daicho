// Linola 支援台帳：プッシュ通知の受け口。通知の中身は送られてこないので、いつも同じ文を出す（会社名や人の名前は出さない）
// 画面は毎回ネットから最新を取る（古い画面が先に出ないようにするため）。つながらない時だけ、前に取った画面を出す
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("push", e => {
  e.waitUntil(self.registration.showNotification("Linola 支援台帳", { body: "履歴がまだの予定があります", icon: "icon-180_1.png", badge: "favicon_1.png", tag: "linola-tt", renotify: true, data: { go: "#/tt" } }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close(); const go = (e.notification.data && e.notification.data.go) || "#/tt";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
    const c = list.find(x => x.url.indexOf(self.registration.scope) === 0);
    if (c) { c.postMessage({ go: go }); return c.focus(); }
    return self.clients.openWindow(self.registration.scope + go);
  }));
});
self.addEventListener("fetch", e => {
  if (e.request.mode !== "navigate") return;
  e.respondWith((async () => {
    const cache = await caches.open("linola-shell");
    try {
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 4000);
      const res = await fetch(self.registration.scope + "index.html?_=" + Date.now(), { cache: "no-store", signal: ctl.signal });
      clearTimeout(t); if (!res.ok) throw 0;
      const body = await res.text();
      const mk = () => new Response(body, { headers: { "Content-Type": "text/html; charset=utf-8" } });
      e.waitUntil(cache.put("shell", mk())); return mk();
    } catch (_) { return (await cache.match("shell")) || fetch(e.request); }
  })());
});
