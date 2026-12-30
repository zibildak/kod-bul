// Raf etiketinden ürün adını okur. Her şey telefonda olur, görüntü hiçbir yere gönderilmez.
// Etikette ad, QR'ın üstünde ve onunla aynı hizada başlar; logo, menşe ve tarih sağda, fiyat altta durur.
// Bu yüzden görüntü QR'a göre düzeltilir, yalnız o bölge okunur, kalanı eski KampanyaBim filtreleriyle elenir.
const ORT = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/';
const K = 84, W = 768, H = 416, X0 = -.8, Y0 = -4.9;  // düzeltilmiş görüntü: QR kenarı K piksel, QR'ın sol üstü (0,0)
const W0 = W, H0 = H, DW = 576, DH = 320;  // yazı arama bu boyda yapılır (telefonda hız için)
let hazir = null, bilgi = null;

const betik = s => new Promise((ok, no) => { const e = document.createElement('script'); e.src = s; e.crossOrigin = 'anonymous'; e.onload = ok; e.onerror = () => { e.remove(); no(new Error(s)); }; document.head.append(e); });
export function hazirla(b) {
  if (b) bilgi = b;
  return hazir || (hazir = (async () => {
    if (!window.ort) await betik(ORT + 'ort.wasm.min.js');
    ort.env.wasm.wasmPaths = ORT; ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) >> 1)) : 1; ort.env.wasm.proxy = true;  // okurken ekran ve kamera donmasın
    ort.env.logLevel = 'error';
    const al = async a => { const r = await fetch(new URL(a, import.meta.url)); if (!r.ok) throw new Error(a); return r; };
    const inen = [0, 0], BOY = 8.75e6, govde = async (a, i) => {  // inerken yüzde bildirir
      const x = await al(a); if (!x.body) return x.arrayBuffer();
      const o = x.body.getReader(), l = []; let n = 0; for (;;) { const { done, value } = await o.read(); if (done) break; l.push(value); n += value.length; inen[i] = n; if (bilgi) bilgi(Math.min(99, Math.round((inen[0] + inen[1]) / BOY * 100))); }
      const t = new Uint8Array(n); let k = 0; for (const p of l) { t.set(p, k); k += p.length; } return t.buffer;
    };
    const [d, r, h] = await Promise.all([govde('det.onnx', 0), govde('rec.onnx', 1), al('harf.txt').then(x => x.text())]);
    const o = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' };
    const det = await ort.InferenceSession.create(d, o), rec = await ort.InferenceSession.create(r, o);
    const harf = ['', ...h.replace(/\r/g, '').split('\n').filter((x, i, a) => i < a.length - 1 || x), ' '].map(turkce);
    return { det, rec, harf };
  })().catch(e => { hazir = null; throw e; }));
}

const buyuk = s => s.toLocaleUpperCase('tr');
// Okuyucunun bildiği her harfin Türk alfabesindeki karşılığı; karşılığı olmayan (Yunanca vb.) hiç seçilmez
function turkce(h) {
  if (h === '' || /^[A-Za-z0-9ÇĞİÖŞÜçğıöşü .,%&+\-*\/'"()₺:!|]$/.test(h)) return h;
  for (const [t, n] of [['Ö', 'ÕŌÔÒÓŐ'], ['Ü', 'ÙÚÛŪŰ'], ['İ', 'ÍÌÎÏĪ'], ['Ğ', 'ĜĢǦĠŜŠŚĈČĆĊ'], ['Ş', 'Ș'], ['A', 'ÁÀÃÅÂÄ'], ['E', 'ÉÈÊËĖĒĘ']]) if (n.includes(h)) return t;
  return null;
}

// ---- görüntü ----
export function duzelt(kaynak, q) {  // q: QR köşeleri (sol üst, sağ üst, sağ alt, sol alt)
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  const ux = (q[1].x - q[0].x + q[2].x - q[3].x) / 2, uy = (q[1].y - q[0].y + q[2].y - q[3].y) / 2;
  const vx = (q[3].x - q[0].x + q[2].x - q[1].x) / 2, vy = (q[3].y - q[0].y + q[2].y - q[1].y) / 2, d = ux * vy - uy * vx;
  if (d < 100) return null;  // ters ya da çok küçük
  const a = K * vy / d, b = -K * uy / d, e = -K * vx / d, f = K * ux / d;
  g.fillStyle = '#888'; g.fillRect(0, 0, W, H); g.imageSmoothingQuality = 'high';
  g.setTransform(a, b, e, f, -X0 * K - a * q[0].x - e * q[0].y, -Y0 * K - b * q[0].x - f * q[0].y);
  g.drawImage(kaynak, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0);
  return c;
}
function tensor(c, x, y, w, h, tw, th) {
  const t = document.createElement('canvas'); t.width = tw; t.height = th;
  const g = t.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(c, x, y, w, h, 0, 0, tw, th);
  const p = g.getImageData(0, 0, tw, th).data, n = tw * th, f = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) { f[i] = p[i * 4 + 2] / 127.5 - 1; f[n + i] = p[i * 4 + 1] / 127.5 - 1; f[2 * n + i] = p[i * 4] / 127.5 - 1; }
  return new ort.Tensor('float32', f, [1, 3, th, tw]);
}
function kutular(m) {  // yazı olan yerler
  const W = DW, H = DH, n = W * H, gor = new Uint8Array(n), o = [], yig = new Int32Array(n);
  for (let s = 0; s < n; s++) {
    if (m[s] <= .3 || gor[s]) continue;
    let k = 0, top = 0, x0 = W, y0 = H, x1 = 0, y1 = 0, u = 0; yig[u++] = s; gor[s] = 1;
    while (u) {
      const i = yig[--u], x = i % W, y = (i - x) / W; k++; top += m[i];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1])
        if (j >= 0 && m[j] > .3 && !gor[j]) { gor[j] = 1; yig[u++] = j; }
    }
    const w = x1 - x0 + 1, h = y1 - y0 + 1; if (Math.min(w, h) < 3 || top / k < .5) continue;
    const d = w * h * 1.6 / (2 * (w + h));
    o.push({ x0: Math.max(0, x0 - d), y0: Math.max(0, y0 - d), x1: Math.min(W, x1 + 1 + d), y1: Math.min(H, y1 + 1 + d) });
  }
  const kx = W0 / W, ky = H0 / H; return o.map(k => ({ x0: k.x0 * kx, x1: k.x1 * kx, y0: k.y0 * ky, y1: k.y1 * ky })).map(k => ({ ...k, h: k.y1 - k.y0, w: k.x1 - k.x0, y: (k.y0 + k.y1) / 2 }));
}
function zemin(g, x, y, w, h) {  // bölgenin zemin rengi: açık piksellerin ortancası
  x = Math.max(0, Math.round(x)); y = Math.max(0, Math.round(y));
  const p = g.getImageData(x, y, Math.max(1, Math.min(W - x, Math.round(w))), Math.max(1, Math.min(H - y, Math.round(h)))).data, l = [];
  for (let i = 0; i < p.length; i += 16) l.push([p[i], p[i + 1], p[i + 2]]);
  l.sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2]);
  const u = l.slice(l.length >> 1), o = u[u.length >> 1], t = o[0] + o[1] + o[2] + 1; return { r: o[0] / t, m: o[2] / t, t };
}

// ---- eleme: KampanyaBim'deki kurallar ----
const GURULTU = ['YERLİ', 'ÜRETİM', 'MENŞEİ', 'TÜRKİYE', 'AKTÜEL', 'MAĞAZA', 'KODU', 'YENİ', 'FİYAT', 'TARİH', 'TARİHİ', 'SAAT', 'TUTAR', 'NAKİT', 'MİKTAR', 'KAMPANYA', 'DEĞİŞİM', 'İMALAT', 'BİRİM', 'DAHİL'];
const ETIKET = ['YERLİ ÜRETİM', 'F D TARİHİ', 'Ü YERİ', 'KDV DAHİL', 'AKTÜEL', 'MENŞEİ TÜRKİYE'];
const KOD = /^[A-ZÇĞİÖŞÜ8]\s?[\dOISB]{3}$/;
const GRAMAJ = /^\d+([.,xX*+]\d+)*\s*(G|GR|KG|ML|L|LT|CL|M|MT|CM|ADET|AD|Lİ|LI|LU|LÜ|TB|PK)?\.?$/;
export function benzer(a, b) {  // 0..1
  const n = Math.max(a.length, b.length); if (!n) return 1;
  let s = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const y = [i]; for (let j = 1; j <= b.length; j++) y[j] = Math.min(y[j - 1] + 1, s[j] + 1, s[j - 1] + (a[i - 1] !== b[j - 1])); s = y; }
  return (n - s[b.length]) / n;
}
export function temiz(s) {  // bir satırın yazısı
  return buyuk(s).replace(/^[*\s]+/, '').replace(/\s*\d+[,.]\d{2,3}\s*(₺|TL).*$/, '').replace(/(\d)[,.](\d)/g, '$1\u0001$2').replace(/%\s*(?=\d)/g, '\u0002')
    .replace(/[^A-ZÇĞİÖŞÜ0-9\s\u0001\u0002+&]/g, ' ').replace(/\u0001/g, ',').replace(/\u0002/g, '%').replace(/\s+/g, ' ').trim();
}
// satırlar: {yazi, guven, x0, x1, y, h} QR biriminde, yukarıdan aşağı
export function suz(satirlar, duzelten = x => x) {  // duzelten null: ham yazı, gürültü elemesi yok
  const ham = duzelten === null; if (ham) duzelten = x => x;
  let l = satirlar.map(s => ({ ...s, t: temiz(s.yazi) })).filter(s => s.guven >= .35 && s.t);
  // mağaza kodu (B227) ve altı ad değildir; gramaj satırı, yalnız rakam ve 2 harften kısa satır da
  const m = l.findIndex(s => KOD.test(s.t) && (s.y > -.75 || s.serbest)); if (m >= 0) l = l.slice(0, m);  // hemen QR'ın üstünde
  l = l.filter(s => !GRAMAJ.test(s.t) && !/^[\dOBSI]{1,4} ?G$/.test(s.t) && !/^[\d.,\s\-*]+$/.test(s.t) && (s.t.length > 2 || (/^[A-ZÇĞİÖŞÜ][A-ZÇĞİÖŞÜ0-9]$/.test(s.t) && s.guven > .9 && s.y < -1.5)));  // LG, HP gibi marka satırı kalsın
  l = l.filter(s => (s.t.match(/[A-ZÇĞİÖŞÜ]/g) || []).length > 1 && (!s.serbest || s.guven > .8));  // "119 00T" fiyattır
  l = l.filter(s => !ETIKET.some(e => benzer(s.t, e) > .65));
  const ek = Math.max(0, ...l.map(s => s.guven)); l = l.filter(s => s.guven > ek - .3);  // ötekiler netken bulanık çıkan satır lekedir
  const en = Math.max(0, ...l.map(s => s.h)); l = l.filter(s => s.h >= en * .4);  // en büyük yazının %40'ından küçükse at
  if (!l.length) return { ad: '', guven: 0, supheli: true };
  const ad = l.map(s => {
    let i = 0; const n = s.t.length;
    return s.t.split(' ').filter(k => {
      const x = s.x0 + (s.x1 - s.x0) * i / n; i += k.length + 1;
      if (!ham && x > 4.4 && GURULTU.some(g => benzer(k, g) > .65)) return false;  // logo ve tarih sağda durur; solda "KODU", "SAAT" ürün adı olabilir
      return k.length > 1 || /\d/.test(k) || k === '&' || k === '+';
    }).map(duzelten).join(' ');
  }).filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
  return { ad: ad.length > 2 ? ad : '', supheli: l.some(s => s.guven < .75), guven: l.reduce((a, s) => a + s.guven * s.t.length, 0) / l.reduce((a, s) => a + s.t.length, 0) };
}

// Okuyucu İ, Ğ, Ş, Ç işaretlerini sık düşürüyor. Harflerin üst ve alt çizgisi bulunur, taşan mürekkep görüntüde aranır:
// üstte varsa I → İ, G → Ğ; altta varsa S → Ş, C → Ç. Üstte yoksa İ → I.
const DUZ = /[ABDEFHKLMNPRTUVYZX]/, median = a => a.sort((x, y) => x - y)[a.length >> 1];
function isaretle(g, k, harfler, yer) {
  const pay = Math.round(k.h * .14), X = Math.max(0, Math.round(k.x0)), Y = Math.max(0, Math.round(k.y0) - pay), w = Math.min(W - X, Math.round(k.w)), b = Math.min(H - Y, Math.round(k.h) + 2 * pay);
  if (w < 12 || b < 12) return harfler;
  const p = g.getImageData(X, Y, w, b).data, L = new Float32Array(w * b); for (let i = 0; i < L.length; i++) L[i] = (p[i * 4] + p[i * 4 + 1]) / 2;
  const pen = (o, r) => {  // harfin çevresindeki en koyu değerler, satır satır
    const m = Math.round(o * w), a = Math.max(0, m - r), z = Math.min(w, m + r + 1), l = []; for (let y = 0; y < b; y++) { let e = 255; for (let x = a; x < z; x++) if (L[y * w + x] < e) e = L[y * w + x]; l.push(e); }
    const t = []; for (let y = 0; y < b; y++) for (let x = a; x < z; x++) t.push(L[y * w + x]); t.sort((x, y) => x - y); return { l, koyu: t[Math.floor(t.length * .04)], acik: t[Math.floor(t.length * .9)] };
  };
  const ust = [], alt = [];
  harfler.forEach((h, i) => {
    if (!DUZ.test(h)) return; const { l, koyu, acik } = pen(yer[i], Math.round(k.h * .16)); if (acik - koyu < 50) return; const e = (koyu + acik) / 2;
    let y = b >> 1; const d = Math.max(2, Math.round(b * .3)); let u = -1, a = -1; for (let q = y; q >= 0; q--) if (l[q] < e) u = q; else if (u >= 0 && u - q > d / 3) break; for (let q = y; q < b; q++) if (l[q] < e) a = q; else if (a >= 0 && q - a > d / 3) break;
    if (u >= 0 && a > u) { ust.push([yer[i] * w, u]); alt.push([yer[i] * w, a]); }
  });
  if (ust.length < 2) return harfler;
  const cizgi = n => { const s = []; for (let i = 0; i < n.length; i++) for (let j = i + 1; j < n.length; j++) if (n[j][0] - n[i][0] > k.h * .8) s.push((n[j][1] - n[i][1]) / (n[j][0] - n[i][0])); const m = s.length > 2 ? Math.max(-.2, Math.min(.2, median(s))) : 0, c = median(n.map(q => q[1] - m * q[0])); return x => m * x + c; };
  const U = cizgi(ust), A = cizgi(alt), boy = A(w / 2) - U(w / 2); if (boy < 9) return harfler;
  const leke = (o, y0, y1, r) => {  // o bantta zeminden belirgin koyuluk var mı (0..1)
    const { l, koyu, acik } = pen(o, r); let e = 0, n = 0; for (let y = Math.max(0, Math.round(y0)); y <= Math.min(b - 1, Math.round(y1)); y++) { const v = (acik - l[y]) / (acik - koyu + 1); e = Math.max(e, v); if (v > .4) n++; } return { e, n };
  };
  return harfler.map((h, i) => {
    const x = yer[i] * w, r = Math.max(2, Math.round(boy * .13));
    if (/[Iİl|!]/.test(h)) { const q = leke(yer[i], U(x) - boy * .34, U(x) - boy * .13, r); return q.e > .5 && q.n >= Math.max(1, boy * .06) ? 'İ' : h === 'İ' && q.e > .3 ? 'İ' : 'I'; }
    if (h === 'G') { const q = leke(yer[i], U(x) - boy * .34, U(x) - boy * .13, r); return q.e > .5 && q.n >= Math.max(1, boy * .05) ? 'Ğ' : h; }
    if (h === 'S' || h === 'C') { const q = leke(yer[i], A(x) + boy * .12, A(x) + boy * .28, r); return q.e > .5 && q.n >= Math.max(1, boy * .05) ? (h === 'S' ? 'Ş' : 'Ç') : h; }
    return h;
  });
}
async function satirOku(c, rec, harf, k, en) {
  const RW = Math.min(1200, Math.max(32, Math.ceil(48 * en * k.w / k.h / 8) * 8)), r = await rec.run({ [rec.inputNames[0]]: tensor(c, k.x0, k.y0, k.w, k.h, RW, 48) }), t = r[rec.outputNames[0]], [, T, C] = t.dims, v = t.data;
  const h = [], yer = []; let top = 0, onc = '';
  for (let i = 0; i < T; i++) {
    let e = 0, ev = -1; for (let j = 0; j < C; j++) if (v[i * C + j] > ev && harf[j] !== null) { ev = v[i * C + j]; e = j; }
    const a = harf[e] || ''; if (a && a !== onc) { h.push(a === 'i' ? 'İ' : a === 'ı' ? 'I' : a); yer.push((i + .5) / T); top += ev; }
    onc = a;
  }
  return { harf: h, yer, guven: h.length ? top / h.length : 0 };
}
// serbest: bu karede QR yok, son görülen QR'ın yalnız boyu ve eğimi kullanılır; ad, soldan hizalı en iri satır kümesidir
export async function adOku(kaynak, q, duzelten, serbest) {
  const { det, rec, harf } = await hazirla(), bos = { ad: '', guven: 0, supheli: true, satirlar: [] };
  if (serbest) {  // karenin ortası tuvalin ortasına, kare geniş ise sığacak kadar küçült
    const boy = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), kat = Math.min(1.5, Math.max(1, kaynak.width / boy(q[1], q[0]) / (W / K), kaynak.height / boy(q[3], q[0]) / (H / K))); q = q.map(p => ({ x: q[0].x + (p.x - q[0].x) * kat, y: q[0].y + (p.y - q[0].y) * kat }));
    const X = W / 2 / K + X0, Y = H / 2 / K + Y0, u = { x: q[1].x - q[0].x, y: q[1].y - q[0].y }, v = { x: q[3].x - q[0].x, y: q[3].y - q[0].y };
    const dx = kaynak.width / 2 - q[0].x - u.x * X - v.x * Y, dy = kaynak.height / 2 - q[0].y - u.y * X - v.y * Y; q = q.map(p => ({ x: p.x + dx, y: p.y + dy }));
  }
  const c = duzelt(kaynak, q); if (!c) return bos;
  const g = c.getContext('2d'), dr = await det.run({ [det.inputNames[0]]: tensor(c, 0, 0, W, H, DW, DH) }), hepsi = kutular(dr[det.outputNames[0]].data);
  let bx = x => x / K + X0, by = y => y / K + Y0, ref;
  if (serbest) {
    const l = hepsi.filter(k => k.h <= K * 1.1 && k.h >= K * .2 && k.w >= k.h * 1.3 && k.x0 > 4); let en = null, ep = 0;
    for (const a of l) { const m = l.filter(k => Math.abs(k.x0 - a.x0) < K * .5), p = m.reduce((t, k) => t + k.h * Math.min(k.w, K * 5), 0); if (p > ep) { ep = p; en = m; } }
    if (!en) return bos;
    const x = median(en.map(k => k.x0)), y = Math.max(...en.map(k => k.y)), i = en.reduce((a, k) => k.h * k.w > a.h * a.w ? k : a); bx = t => (t - x) / K; by = t => (t - y) / K - .2; ref = zemin(g, i.x0, i.y0, i.w, i.h);
  } else ref = zemin(g, (1.5 - X0) * K, (-.95 - Y0) * K, 1.5 * K, .6 * K);
  // zemin rengi etiketinki gibi olmalı (arkadaki koli yazısı elenir); parlama olabildiği için bir alttaki satıra da bakılır
  const renk = k => zemin(g, k.x0, k.y0, k.w, k.h), ayni = (a, b) => Math.abs(a.r - b.r) < .13 && Math.abs(a.m - b.m) < .15 && a.t > b.t * .35;
  const kb = hepsi.filter(k => by(k.y) < -.1 && by(k.y) > -4.6 && k.h <= K * 1.1 && k.h <= k.w * 1.3), taban = [ref];
  // QR hizasında başlayan satırlar, aynı satırda hemen yanından devam edenlerle
  const sat = kb.filter(k => bx(k.x0) > -.75 && bx(k.x0) < .8).sort((a, b) => b.y - a.y).filter(k => { const z = renk(k), v = taban.some(t => ayni(z, t)); if (v) taban[1] = z; return v; }).reverse().map(k => [k]);
  for (const k of kb.filter(k => bx(k.x0) >= .8).sort((a, b) => a.x0 - b.x0)) {
    const s = sat.find(s => { const z = s[s.length - 1]; return Math.abs(z.y - k.y) < Math.max(z.h, k.h) * .45 && k.x0 - z.x1 < z.h * .8 && Math.min(z.h, k.h) / Math.max(z.h, k.h) > .5; }); if (s) s.push(k);
  }
  const satirlar = []; let eksik = false;
  for (const s of sat.slice(0, 8)) {
    const l = []; for (const k of s) l.push(await satirOku(c, rec, harf, k, 1));
    const t = temiz(l.map(r => r.harf.join('')).join(' ')); if (KOD.test(t) && (serbest || by(s[0].y) > -.75)) break;  // mağaza kodu: altında ad yok
    const bosa = GRAMAJ.test(t) || /^[\d.,\s]+$/.test(t) || ETIKET.some(e => benzer(t, e) > .65);  // ad değil, yeniden okumaya değmez
    const yz = []; let gt = 0, gn = 0;
    for (let i = 0; i < s.length; i++) {
      const k = s[i]; let r = l[i];
      const kisa = r => r.harf.length < k.w / k.h;  // kutunun genişliğine göre az harf çıktıysa bir şey kaçmıştır
      if (!bosa) for (const en of [1.25, .85]) if (r.guven < .93 || kisa(r)) { const y = await satirOku(c, rec, harf, k, en); if (kisa(r) ? y.harf.length > r.harf.length : y.guven > r.guven && y.harf.length >= r.harf.length) r = y; }
      if (!bosa && kisa(r)) eksik = true;
      yz.push(isaretle(g, k, r.harf, r.yer).join('').trim()); gt += r.guven * r.harf.length; gn += r.harf.length;
    }
    satirlar.push({ yazi: yz.join(' '), guven: gn ? gt / gn : 0, x0: bx(s[0].x0), x1: bx(s[s.length - 1].x1), y: by(s[0].y), h: s[0].h / K, serbest });
  }
  const a = suz(satirlar, duzelten); return { ...a, supheli: a.supheli || eksik, satirlar, tuval: c, hepsi };
}
