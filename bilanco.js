// Aylık bilanço formu: plan sütunlarını tahminle doldurur, "olan" sütunlarına çalışan yazar.
// Bilgiler yalnız bu telefonda (localStorage) durur, hiçbir yere gönderilmez.
(() => {
const K = 'kb_bilanco';
// Haftanın günlerine göre ciro ağırlığı (0 = pazar). Cuma en yoğun, hafta sonu yoğun.
const AGIRLIK = { 0: 1.02, 1: 0.90, 2: 1.00, 3: 0.90, 4: 0.92, 5: 1.20, 6: 1.06 };
// İzin önce bu günlere verilir, günde bir kişi: perşembe, salı, pazar, cumartesi; kişi fazlaysa pazartesi, çarşamba
const IZIN_SIRA = [4, 2, 0, 6, 1, 3];
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const GK = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
const $ = id => document.getElementById(id);

let V; try { V = JSON.parse(localStorage.getItem(K)) || {}; } catch (e) { V = {}; }
V.m = V.m || {}; V.a = V.a || {};
const kaydet = () => { try { localStorage.setItem(K, JSON.stringify(V)); } catch (e) {} };

let ay = V.son || (() => { const t = new Date(); if (t.getDate() >= 20) t.setMonth(t.getMonth() + 1, 1); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0'); })();
const A = () => (V.a[ay] = V.a[ay] || { n: '', s: 194, kapali: [], elle: {}, oc: {}, os: {}, mg: {} });

const sayi = s => { if (s == null || s === '') return null; s = String(s).trim().replace(/\s|TL|₺/gi, ''); if (!s) return null;
  s = /,/.test(s) ? s.replace(/\./g, '').replace(',', '.') : (/^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '') : s);
  const n = Number(s); return isFinite(n) ? n : null; };
const yaz = (n, k = 0) => n == null || !isFinite(n) ? '' : n.toLocaleString('tr-TR', { maximumFractionDigits: k, minimumFractionDigits: 0 });
const yuvarla = (n, b) => Math.round(n / b) * b;

// Toplamı birim birim (ciro 500 TL, saat yarım saat) ağırlıklara göre dağıtır; toplam tam tutar
function dagit(toplam, agirlik, birim) {
  const s = agirlik.reduce((a, b) => a + b, 0), u = Math.round(toplam / birim);
  if (!s || u <= 0) return agirlik.map(() => 0);
  const ham = agirlik.map(w => w / s * u), tam = ham.map(Math.floor);
  let kalan = u - tam.reduce((a, b) => a + b, 0);
  ham.map((h, i) => [h - tam[i], i]).sort((a, b) => b[0] - a[0]).slice(0, kalan).forEach(([, i]) => tam[i]++);
  return tam.map(t => t * birim);
}

function plan() {
  const a = A(), [y, m] = ay.split('-').map(Number), gs = new Date(y, m, 0).getDate();
  const gun = Array.from({ length: gs }, (_, i) => { const d = i + 1; return { d, h: new Date(y, m - 1, d).getDay(), acik: !a.kapali.includes(d) }; });
  const acik = gun.filter(g => g.acik);
  const oac = sayi(a.oac), but = sayi(a.butce);
  const hedef = sayi(a.h) ?? (oac && but ? yuvarla((oac + but) / 2, 500) : (oac || but || 0));
  // Ciro: hedef ortalama × satış günü; elle yazılan günler sabit, kalan ağırlıkla dağılır
  const T = hedef * acik.length, elle = acik.filter(g => sayi(a.elle[g.d]) != null);
  const serbest = acik.filter(g => sayi(a.elle[g.d]) == null);
  const kalan = Math.max(0, T - elle.reduce((s, g) => s + sayi(a.elle[g.d]), 0));
  const pay = dagit(kalan, serbest.map(g => AGIRLIK[g.h]), 500);
  for (const g of gun) g.pc = 0;
  elle.forEach(g => { g.pc = sayi(a.elle[g.d]); g.elle = true; });
  serbest.forEach((g, i) => { g.pc = pay[i]; });
  // Saat: çalışan × aylık saat; yoğun günde fazla, izinli günde az
  const N = Math.max(0, Math.round(sayi(a.n) || 0)), H = N * (sayi(a.s) || 0);
  const izin = {}; for (let i = 0; i < N; i++) { const h = IZIN_SIRA[i % 6]; izin[h] = (izin[h] || 0) + 1; }
  const ort = acik.length ? acik.reduce((s, g) => s + g.pc, 0) / acik.length : 0;
  const w = acik.map(g => { const r = ort ? g.pc / ort : AGIRLIK[g.h]; return Math.max(0.2, (0.55 + 0.45 * r) * (1 - 0.25 * (izin[g.h] || 0) / (N || 1))); });
  const saat = dagit(H, w, 0.5);
  // Buçuklu saat haftada en çok 2 gün; fazlası ikişer eşlenip biri yukarı biri aşağı yuvarlanır (toplam değişmez)
  const ilk = (new Date(y, m - 1, 1).getDay() + 6) % 7, hafta = {}, fazla = [];
  acik.forEach((g, i) => { if (saat[i] % 1) (hafta[Math.floor((g.d - 1 + ilk) / 7)] ||= []).push(i); });
  let kalanBuc = 0;
  for (const l of Object.values(hafta)) { l.sort((a, b) => w[b] - w[a]); kalanBuc += Math.min(2, l.length); fazla.push(...l.slice(2)); }
  if (kalanBuc % 2) { const l = Object.values(hafta).flatMap(x => x.slice(0, 2)); fazla.push(l[l.length - 1]); }
  fazla.sort((a, b) => a - b);
  for (let k = 0; k + 1 < fazla.length; k += 2) { const [a, b] = w[fazla[k]] >= w[fazla[k + 1]] ? [fazla[k], fazla[k + 1]] : [fazla[k + 1], fazla[k]]; saat[a] += 0.5; saat[b] -= 0.5; }
  for (const g of gun) g.ps = 0;
  acik.forEach((g, i) => { g.ps = saat[i]; });
  // Kümülatifler
  let kpc = 0, kps = 0, koc = 0, kos = 0, kmg = 0, noc = 0, nmg = 0;
  for (const g of gun) {
    kpc += g.pc; kps += g.ps; g.kpc = kpc; g.kps = kps; g.kpp = kps ? kpc / kps : null;
    const oc = sayi(a.oc[g.d]), os = sayi(a.os[g.d]), mg = sayi(a.mg[g.d]);
    if (oc != null) { koc += oc; noc++; g.koc = koc; g.ort = koc / noc; }
    if (os != null) { kos += os; g.kos = kos; }
    if (oc != null && os != null && kos) g.kop = koc / kos;
    if (mg != null) { kmg += mg; nmg++; g.kmg = kmg; g.mort = kmg / nmg; }
  }
  return { gun, hedef, satis: acik.length, N, H };
}

// --- Ekran ---
const ALAN = [['kod', 'Mağaza kodu', 'm'], ['ad', 'Mağaza adı', 'm'], ['butce', 'Bütçe ort. ciro'], ['oyil', 'Ö.yıl ort. ciro/M.S.'],
  ['oac', 'Önceki ay ortalama ciro'], ['oam', 'Önceki ay ort. müşteri sayısı'], ['oag', 'Önceki ay alım gücü'], ['oap', 'Önceki ay performansı']];
const PLAN = [['n', 'Çalışan sayısı'], ['s', 'Bir çalışanın aylık saati'], ['h', 'Hedef günlük ciro']];
function alanlar() {
  $('blbilgi').innerHTML = ALAN.map(([k, t, m]) => `<label><span>${t}</span><input data-k="${k}" ${m ? '' : 'inputmode="decimal"'} autocomplete="off"></label>`).join('');
  $('blplan').innerHTML = PLAN.map(([k, t]) => `<label><span>${t}</span><input data-p="${k}" inputmode="decimal" autocomplete="off"></label>`).join('');
}
function ciz() {
  const a = A(), p = plan(), [y, m] = ay.split('-').map(Number);
  $('blayad').textContent = AYLAR[m - 1] + ' ' + y;
  for (const i of $('blbilgi').querySelectorAll('input')) { const k = i.dataset.k, v = ALAN.find(x => x[0] === k)[2] ? V.m[k] : a[k]; i.value = v == null ? '' : (ALAN.find(x => x[0] === k)[2] ? v : yaz(sayi(v), 2)); }
  for (const i of $('blplan').querySelectorAll('input')) { const k = i.dataset.p; i.value = a[k] == null || a[k] === '' ? '' : yaz(sayi(a[k]), 1); }
  $('blplan').querySelector('[data-p=h]').placeholder = p.hedef ? yaz(p.hedef) + ' (otomatik)' : 'otomatik';
  $('blozet').textContent = p.hedef || p.H ? [p.hedef ? 'günlük ' + yaz(p.hedef) : '', p.H ? yaz(p.H, 1) + ' saat' : ''].filter(Boolean).join(' · ') : '';
  const g = p.gun, h = (x, k) => x == null ? '' : yaz(x, k);
  const satir = x => `<tr class="${x.acik ? '' : 'kapali'}${[5, 6, 0].includes(x.h) ? ' hs' : ''}"><th><button type="button" data-d="${x.d}" aria-label="${x.d} ${AYLAR[m - 1]}, kapalı gün yap ya da aç">${x.d}<small>${GK[x.h]}</small></button></th>`
    + `<td><input data-f="elle" data-d="${x.d}" class="${x.elle ? 'elle' : ''}" value="${x.acik ? h(x.pc) : ''}" inputmode="numeric" aria-label="${x.d} plan ciro" ${x.acik ? '' : 'disabled'}></td>`
    + `<td class="olan"></td><td>${x.acik || x.kpc ? h(x.kpc) : ''}</td><td class="olan"></td><td class="olan"></td>`
    + `<td>${x.acik ? h(x.ps, 1) : ''}</td><td class="olan"></td><td>${h(x.kps, 1)}</td><td class="olan"></td><td>${h(x.kpp)}</td><td class="olan"></td>`
    + `<td class="olan"></td><td class="olan"></td><td class="olan"></td></tr>`;
  const bos = Array.from({ length: 31 - g.length }, (_, i) => `<tr class="bos"><th>${g.length + i + 1}</th>${'<td></td>'.repeat(14)}</tr>`).join('');
  $('blgovde').innerHTML = g.map(satir).join('') + bos;
  // Kâğıt başlığı
  const yer = { kod: V.m.kod, ad: V.m.ad, ay: AYLAR[m - 1] + ' ' + y, sg: p.satis, butce: h(sayi(a.butce)), oyil: h(sayi(a.oyil), 2) };
  for (const [k, v] of Object.entries(yer)) $('blk_' + k).textContent = v ?? '';
  for (const k of ['oac', 'oam', 'oag', 'oap']) $('blk_' + k).textContent = h(sayi(a[k]), 2);
}
function sec(yeni) { ay = yeni; V.son = ay; kaydet(); ciz(); }
function kaydir(n) { const [y, m] = ay.split('-').map(Number), t = new Date(y, m - 1 + n, 1); sec(t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0')); }

alanlar();
$('blonce').onclick = () => kaydir(-1);
$('blsonra').onclick = () => kaydir(1);
window.blCiz = ciz;
ciz();
$('blyaz').onclick = () => { ciz(); window.print(); };
$('bil').addEventListener('change', e => {
  const i = e.target; if (i.tagName !== 'INPUT') return;
  const a = A(), v = i.value.trim();
  if (i.dataset.k) { if (ALAN.find(x => x[0] === i.dataset.k)[2]) V.m[i.dataset.k] = v; else a[i.dataset.k] = v; }
  else if (i.dataset.p) a[i.dataset.p] = v;
  else if (i.dataset.f) { const t = a[i.dataset.f], d = i.dataset.d; if (v === '' || sayi(v) == null) delete t[d]; else t[d] = v; }
  kaydet(); ciz();
});
$('blgovde').addEventListener('click', e => {
  const b = e.target.closest('button[data-d]'); if (!b) return;
  const a = A(), d = +b.dataset.d, i = a.kapali.indexOf(d);
  i < 0 ? a.kapali.push(d) : a.kapali.splice(i, 1);
  kaydet(); ciz(); bildir(d + ' ' + AYLAR[+ay.split('-')[1] - 1] + (i < 0 ? ' kapalı gün yapıldı' : ' yeniden açık gün'));
});
$('blsil').onclick = () => {
  if (!confirm($('blayad').textContent + ' için yazdığın her şey silinsin mi?')) return;
  delete V.a[ay]; kaydet(); ciz(); bildir('Bu ayın formu temizlendi');
};
window.blPlan = plan; // deneme için
})();
