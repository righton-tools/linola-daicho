// Linola 支援台帳：プッシュ通知の受け口。会社名や人の名前は出さない
// 画面は毎回ネットから最新を取る（古い画面が先に出ないようにするため）。つながらない時だけ、前に取った画面を出す
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
// 通知が来たら、この端末の宛先を使って「何の通知か」をサーバーに聞く（件数だけ。名前は来ない）。聞けない時は決まった文を出す
const API = "https://script.google.com/macros/s/AKfycbzqWNTd8wMVere3jQVfqRdQi_0kg4PGHdiqFtgvk-3yUNFaMkaUOG6_Su0JQIxcdXb5/exec";
const note = (m, again) => self.registration.showNotification("Linola 支援台帳", { body: m.body, icon: "icon-180_1.png", badge: "favicon_1.png", tag: "linola-" + m.tag, renotify: !again, data: { go: m.go } });
async function onPush() {
  let list = null;
  try {
    const sub = await self.registration.pushManager.getSubscription(); const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 8000);
    const res = await fetch(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ fn: "pushWhat", args: [{ endpoint: sub.endpoint }] }), signal: ctl.signal });
    const d = await res.json(); clearTimeout(t); if (d.ok && d.result.length) list = d.result;
  } catch (_) {}
  if (!list) return note({ body: "台帳に確認することがあります", tag: "tt", go: "#/" });
  // もう出したものは出さない（覚えるのは通知の番号だけ）。新しいものが無い時も、1つは必ず出す決まりなので、一番新しいものを静かに出し直す
  let fresh = [list[0]];
  try { const cache = await caches.open("linola-push"); let seen = []; try { seen = await (await cache.match("seen")).json(); } catch (_) {}
    fresh = list.filter(m => seen.indexOf(m.id) < 0); await cache.put("seen", new Response(JSON.stringify(list.map(m => m.id)))); } catch (_) {}
  if (!fresh.length) return note(list[0], true);
  for (const m of fresh.reverse()) await note(m);
}
self.addEventListener("push", e => e.waitUntil(onPush()));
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
