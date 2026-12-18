// Fotoğraftaki yazıyı telefonda okur (PaddleOCR modelleri, onnxruntime-web). Fotoğraf hiçbir yere gönderilmez.
const ORT = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/';
let hazir = null;

function betik(s) {
  return new Promise((ok, no) => { const e = document.createElement('script'); e.src = s; e.onload = ok; e.onerror = no; document.head.append(e); });
}
async function indir(u, ilerle, pay, bas) {  // ilerlemeyi göstererek indir
  const r = await fetch(u); if (!r.ok) throw new Error(u);
  const top = +r.headers.get('content-length') || 0;
  if (!top || !r.body) return new Uint8Array(await r.arrayBuffer());
  const o = new Uint8Array(top), ok = r.body.getReader(); let n = 0;
  for (;;) { const { done, value } = await ok.read(); if (done) break; o.set(value, n); n += value.length; ilerle(bas + pay * n / top); }
  return o;
}
export function hazirla(ilerle = () => {}) {
  return hazir || (hazir = (async () => {
    if (!window.ort) await betik(ORT + 'ort.wasm.min.js');
    ort.env.wasm.wasmPaths = ORT; ort.env.wasm.numThreads = 1;
    const k = new URL('./', import.meta.url).href;
    const [d, r, h] = await Promise.all([indir(k + 'det.onnx', ilerle, .5, 0), indir(k + 'rec.onnx', ilerle, .4, .5), fetch(k + 'harf.txt').then(x => x.text())]);
    const o = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' };
    const det = await ort.InferenceSession.create(d, o), rec = await ort.InferenceSession.create(r, o);
    ilerle(1);
    return { det, rec, harf: ['', ...h.split('\n').filter((x, i, a) => i < a.length - 1 || x), ' '] };
  })().catch(e => { hazir = null; throw e; }));
}
function tensor(c, x, y, w, h, W, H) {  // tuvalden bölge al, (v/255-.5)/.5, BGR, NCHW
  const t = document.createElement('canvas'); t.width = W; t.height = H;
  const g = t.getContext('2d', { willReadFrequently: true }); g.drawImage(c, x, y, w, h, 0, 0, W, H);
  const p = g.getImageData(0, 0, W, H).data, n = W * H, f = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) { f[i] = p[i * 4 + 2] / 127.5 - 1; f[n + i] = p[i * 4 + 1] / 127.5 - 1; f[2 * n + i] = p[i * 4] / 127.5 - 1; }
  return new ort.Tensor('float32', f, [1, 3, H, W]);
}
function kutular(m, W, H) {  // DB sonrası işlem: eşik, bağlı bölgeler, genişletme
  const b = new Uint8Array(W * H); for (let i = 0; i < b.length; i++) b[i] = m[i] > .3;
  const gor = new Uint8Array(W * H), o = [], yig = new Int32Array(W * H);
  for (let s = 0; s < b.length; s++) {
    if (!b[s] || gor[s]) continue;
    let n = 0, top = 0, x0 = W, y0 = H, x1 = 0, y1 = 0, u = 0; yig[u++] = s; gor[s] = 1;
    while (u) {
      const i = yig[--u], x = i % W, y = (i - x) / W; n++; top += m[i];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1])
        if (j >= 0 && b[j] && !gor[j]) { gor[j] = 1; yig[u++] = j; }
    }
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    if (Math.min(w, h) < 3 || top / n < .5) continue;
    const d = w * h * 1.6 / (2 * (w + h));  // unclip
    o.push([Math.max(0, x0 - d), Math.max(0, y0 - d), Math.min(W, x1 + 1 + d), Math.min(H, y1 + 1 + d)]);
  }
  return o;
}
export async function oku(kaynak, ilerle = () => {}) {
  const { det, rec, harf } = await hazirla();
  const c = kaynak, cw = c.width, ch = c.height;
  const o = Math.min(1, 960 / Math.max(cw, ch)), W = Math.max(32, Math.round(cw * o / 32) * 32), H = Math.max(32, Math.round(ch * o / 32) * 32);
  const dr = await det.run({ [det.inputNames[0]]: tensor(c, 0, 0, cw, ch, W, H) });
  const kx = cw / W, ky = ch / H;
  const kb = kutular(dr[det.outputNames[0]].data, W, H).map(([a, b, x, y]) => [a * kx, b * ky, x * kx, y * ky])
    .sort((p, q) => p[1] - q[1] || p[0] - q[0]).slice(0, 60);
  const sonuc = [];
  for (let i = 0; i < kb.length; i++) {
    ilerle(i / kb.length);
    let [x0, y0, x1, y1] = kb[i]; const w = x1 - x0, h = y1 - y0;
    let kaynak2 = c, sx = x0, sy = y0, sw = w, sh = h;
    if (h > w * 1.5) {  // dikey yazı: 90 derece çevir
      const t = document.createElement('canvas'); t.width = Math.round(h); t.height = Math.round(w);
      const g = t.getContext('2d'); g.translate(0, t.height); g.rotate(-Math.PI / 2); g.drawImage(c, x0, y0, w, h, 0, 0, w, h);
      kaynak2 = t; sx = 0; sy = 0; sw = t.width; sh = t.height;
    }
    const RW = Math.min(1600, Math.max(16, Math.ceil(48 * sw / sh / 8) * 8));
    const r = await rec.run({ [rec.inputNames[0]]: tensor(kaynak2, sx, sy, sw, sh, RW, 48) });
    const t = r[rec.outputNames[0]], [, T, C] = t.dims, v = t.data;
    let yazi = '', onc = 0, gv = [];
    for (let k = 0; k < T; k++) {
      let e = 0, ev = v[k * C]; for (let j = 1; j < C; j++) if (v[k * C + j] > ev) { ev = v[k * C + j]; e = j; }
      if (e && e !== onc) { yazi += harf[e] || ''; gv.push(ev); }
      onc = e;
    }
    const g = gv.length ? gv.reduce((a, b) => a + b) / gv.length : 0;
    if (yazi.trim() && g > .5) sonuc.push({ yazi: yazi.trim(), guven: g, boy: Math.min(w, h) });
  }
  ilerle(1);
  return sonuc;
}
