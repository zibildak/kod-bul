// İnternetsiz çalışma: sayfa ve kod listesi telefonda saklanır, bakılan resimler de.
const AD = 'kb-v1', TEMEL = ['./', 'index.html', 'logo.svg', 'manifest.json', 'simge-180.png', 'simge-192.png', 'hakkinda.webp', 'gelmeyen.js', 'kampanya.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(AD).then(c => c.addAll(TEMEL))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(l => Promise.all(l.filter(k => k !== AD).map(k => caches.delete(k))))
  .then(() => caches.open(AD)).then(c => c.keys().then(l => Promise.all(l.filter(r => /\/ocr\/|\/resim\/|jsqr|etiket\/(det\.onnx|rec\.onnx|harf\.txt)/.test(r.url)).map(r => c.delete(r)))))  // kaldırılan fotoğraf aracı, eski bulanık resimler, eski okuyucu
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url);
  if (q.method !== 'GET') return;
  if (u.origin === location.origin) e.respondWith(/\/(resim|afis)\/|\/etiket\/.*\.(onnx|txt|wasm)$/.test(u.pathname) ? once(q) : ag(q, u).then(r => q.mode === 'navigate' || q.destination === 'worker' ? yalit(r) : r));
  else if (u.href.startsWith('https://cdn.jsdelivr.net/npm/onnxruntime-web@')) e.respondWith(once(q));  // etiket okuyucu
});
// Sayfa yalıtılınca etiket okuyucu birden çok çekirdek kullanabilir (GitHub Pages bu başlıkları veremiyor)
function yalit(r) {
  if (!r.ok) return r;
  const h = new Headers(r.headers); h.set('Cross-Origin-Opener-Policy', 'same-origin'); h.set('Cross-Origin-Embedder-Policy', 'credentialless');
  return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
}
async function once(q) {  // önce telefondaki kopya
  const c = await caches.open(AD), h = await c.match(q);
  if (h) return h;
  const r = await fetch(q);
  if (r.ok) c.put(q, r.clone());
  return r;
}
async function ag(q, u) {  // önce internet, yoksa son kaydedilen
  const c = await caches.open(AD), k = new URL(u); k.search = '';
  try {
    const r = await fetch(q);
    if (r.ok) c.put(k.href, r.clone());
    return r;
  } catch (hata) {
    const h = await c.match(k.href) || (q.mode === 'navigate' && (await c.match(new URL('./', location).href) || await c.match(new URL('index.html', location).href)));
    if (!h) throw hata;
    if (!k.pathname.endsWith('kodlar.json')) return h;
    return new Response(await h.blob(), { headers: { 'content-type': 'application/json', 'x-kb-cevrimdisi': '1' } });
  }
}
