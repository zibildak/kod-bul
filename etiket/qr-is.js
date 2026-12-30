// QR çözücü: arka planda çalışır (olmazsa sayfada). Küçük ve bulanık QR'ı keskinleştirip zxing ile okur.
const QRK = self.document ? document.currentScript.src : self.location.href;
if (!self.document) importScripts(new URL('qr.js', QRK).href);
let qrHaz = null;
const qrHazir = () => qrHaz || (qrHaz = Promise.resolve(ZXingWASM.prepareZXingModule({ overrides: { locateFile: () => new URL('qr.wasm', QRK).href }, fireImmediately: true })).catch(e => { qrHaz = null; throw e; }));
function qrKutu(b, w, H, r) {  // kutu bulanıklığı
  const n = w * H, t = new Float32Array(n), u = new Float32Array(n), m = 1 / (2 * r + 1), s = new Float32Array(w);
  for (let y = 0; y < H; y++) { let a = 0; const z = y * w; for (let x = -r; x <= r; x++) a += b[z + Math.max(0, Math.min(w - 1, x))]; for (let x = 0; x < w; x++) { t[z + x] = a * m; a += b[z + Math.min(w - 1, x + r + 1)] - b[z + Math.max(0, x - r)]; } }
  for (let y = -r; y <= r; y++) { const z = Math.max(0, Math.min(H - 1, y)) * w; for (let x = 0; x < w; x++) s[x] += t[z + x]; }
  for (let y = 0; y < H; y++) { const z = y * w, p = Math.min(H - 1, y + r + 1) * w, q = Math.max(0, y - r) * w; for (let x = 0; x < w; x++) { u[z + x] = s[x] * m; s[x] += t[p + x] - t[q + x]; } }
  return u;
}
async function qrCoz(d, v, egik) {  // v: [gürültü, keskinlik yarıçapı, keskinlik, zemin yarıçapı] ya da null
  await qrHazir(); const a = d.data, W = d.width, H = d.height, m = W * H;
  if (v) {
    const [r0, r1, k, r2] = v; let x = new Float32Array(m); for (let i = 0, j = 0; i < m; i++, j += 4) x[i] = a[j] * .45 + a[j + 1] * .55;
    if (r0) x = qrKutu(x, W, H, r0); const b = qrKutu(x, W, H, r1), z = qrKutu(x, W, H, r2);
    for (let i = 0, j = 0; i < m; i++, j += 4) a[j] = a[j + 1] = a[j + 2] = Math.max(0, Math.min(255, 128 + 2 * (x[i] - z[i] + k * (x[i] - b[i]))));
  }
  const l = await ZXingWASM.readBarcodes(d, { formats: ['QRCode'], tryHarder: true, tryRotate: !!egik, tryInvert: false, tryDownscale: !v, binarizer: v ? 'FixedThreshold' : 'LocalAverage', maxNumberOfSymbols: 4 });
  return l.filter(r => r.isValid).map(r => ({ s: r.text, q: ['topLeft', 'topRight', 'bottomRight', 'bottomLeft'].map(k => ({ x: r.position[k].x, y: r.position[k].y })) }));
}
if (!self.document) { qrHazir().catch(() => {}); onmessage = e => qrCoz(e.data.d, e.data.v, e.data.e).then(l => postMessage({ i: e.data.i, l }), () => postMessage({ i: e.data.i, l: [] })); }
