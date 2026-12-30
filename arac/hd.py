"""Kanal afişinin BİM sitesindeki net hâlini bulur. Ürün resmi oradan kesilir, kod kanal afişinden alınır."""
import hashlib, html, io, os, re, time, urllib.parse
from pathlib import Path
import cv2, numpy as np
from PIL import Image, ImageDraw

SAYFA = "https://www.bim.com.tr/Categories/680/afisler.aspx"
SIFT = cv2.SIFT_create(5000, contrastThreshold=.02)


def _iz(im):
    return SIFT.detectAndCompute(cv2.cvtColor(np.asarray(im), cv2.COLOR_RGB2GRAY), None)


def _gri(im):
    return cv2.GaussianBlur(cv2.cvtColor(np.asarray(im), cv2.COLOR_RGB2GRAY), (0, 0), 1.5).astype(np.float32)


def benzer(a, b, l, u, r, b_):
    """İki gri resmin aynı bölgesi ne kadar aynı (1 = birebir)"""
    x, y = a[int(u):int(b_), int(l):int(r)].ravel(), b[int(u):int(b_), int(l):int(r)].ravel()
    x, y = x - x.mean(), y - y.mean()
    n = float(np.sqrt((x @ x) * (y @ y)))
    return float(x @ y) / n if n > 1 else 0.


class Afisler:
    """Sitedeki afişler; ilk gerektiğinde bir kez indirilir. Site açılmazsa boş kalır, eski yöntem sürer."""

    def __init__(self, getir):
        self.getir, self.l = getir, None
        self.bellek = Path(os.environ["HD_BELLEK"]) if os.environ.get("HD_BELLEK") else None

    def yukle(self):
        self.l, self.inen, kalan = [], 0, set()
        if self.bellek:
            self.bellek.mkdir(parents=True, exist_ok=True)
        try:
            s = self.getir(SAYFA).decode("utf8", "ignore")
        except Exception as e:
            print("BİM sayfası açılmadı", repr(e), flush=True)
            return
        for u in dict.fromkeys(html.unescape(x) for x in re.findall(r'data-bigimg="([^"]+)"', s)):
            try:
                self.l.append(self._al(u, kalan))
            except Exception as e:
                print("BİM afişi atlandı", u[-45:], repr(e), flush=True)
        for f in self.bellek.iterdir() if self.bellek else ():  # siteden kalkmış afişler
            if f.stem not in kalan:
                f.unlink()
        print("BİM sitesinde", len(self.l), "afiş,", self.inen, "yeni indi", flush=True)

    def _al(self, u, kalan):
        """Afiş ve izleri; HD_BELLEK klasörü verilmişse daha önce inen oradan gelir."""
        ad = hashlib.sha1(u.encode()).hexdigest()[:16]
        kalan.add(ad)
        fr, fi = (self.bellek / (ad + ".jpg"), self.bellek / (ad + ".npz")) if self.bellek else (None, None)
        if fi and fr.exists() and fi.exists():
            try:
                z = np.load(fi)
                return Image.open(io.BytesIO(fr.read_bytes())).convert("RGB"), [cv2.KeyPoint(float(x), float(y), 1) for x, y in z["k"]], z["d"].astype(np.float32)
            except Exception:
                pass  # bozuk kayıt: yeniden indir
        b = self.getir(urllib.parse.quote(u.strip(), safe=":/?&=%"))
        self.inen += 1
        time.sleep(.2)
        im = Image.open(io.BytesIO(b)).convert("RGB")
        k, d = _iz(im.resize((im.width * 5 // 8, im.height * 5 // 8), Image.LANCZOS))  # kanal afişiyle yakın ölçü
        if fi and d is not None:
            fr.write_bytes(b)
            np.savez(fi, k=np.float32([p.pt for p in k]), d=d.astype(np.uint8))  # SIFT değerleri 0-255 tam sayı
        return im, k, d

    def bul(self, resim):
        """(net afiş, kanal->net dönüşümü) ya da None"""
        if self.l is None:
            self.yukle()
        ka, da = _iz(resim)
        if da is None:
            return None
        en = (0, None, None)
        for im, kb, db in self.l:
            if db is None or len(db) < 2:
                continue
            e = [p[0] for p in cv2.FlannBasedMatcher({"algorithm": 1, "trees": 4}, {"checks": 32}).knnMatch(da, db, k=2)
                 if len(p) == 2 and p[0].distance < .7 * p[1].distance]
            if len(e) < 60:
                continue
            M, ic = cv2.findHomography(np.float32([ka[m.queryIdx].pt for m in e]), np.float32([kb[m.trainIdx].pt for m in e]) * 1.6, cv2.RANSAC, 4)
            n = int(ic.sum()) if M is not None else 0
            if n > en[0]:
                en = (n, im, M)
        n, im, M = en
        if n < 150:
            return None
        # Afişlerin üst başlığı hep aynı; asıl içerik de tutmalı
        W, H = resim.size
        a, b = _gri(resim), _gri(cv2.warpPerspective(np.asarray(im), np.linalg.inv(M), (W, H), flags=cv2.INTER_AREA, borderMode=cv2.BORDER_REPLICATE))
        p = [benzer(a, b, W * x / 5, H * y / 8, W * (x + 1) / 5, H * (y + 1) / 8) for y in range(1, 8) for x in range(5)]
        if np.median(p) < .6:
            return None
        return im, M, (a, b)


def don(M, l, u, r, b):
    """Kanal afişindeki kutunun net afişteki yeri"""
    p = cv2.perspectiveTransform(np.float32([[[l, u], [r, u], [r, b], [l, b]]]), M)[0]
    return p[:, 0].min(), p[:, 1].min(), p[:, 0].max(), p[:, 1].max()


def yeri(es, resim, k):
    """Ürünün afişin tamamındaki yeri: soldan, üstten, en, boy (binde)"""
    l, u, r, b = k["kutu"]
    W, H = resim.size
    if es:
        l, u, r, b = don(es[1], l, u, r, b)
        W, H = es[0].size
    l, u, r, b = max(0, l - 6), max(0, u - 6), min(W, r + 6), min(H, b + 6)
    return [round(float(v)) for v in (l / W * 1000, u / H * 1000, (r - l) / W * 1000, (b - u) / H * 1000)]


def afis(es, resim, ks, yol):
    """Afişin tamamını yazar; net afişse kodlar kanal afişinden üstüne konur."""
    if not es:
        return resim.save(yol, "WEBP", quality=80, method=6)
    net, M = es[0].copy(), es[1]
    t = Image.fromarray(cv2.warpPerspective(np.asarray(resim), M, net.size, flags=cv2.INTER_CUBIC, borderValue=(255, 255, 255)))
    for k in ks:
        l, u, r, b = k["yer"]
        q = [round(float(v)) for v in don(M, l - 2, u - 2, r + 2, b + 2)]
        q = [max(0, q[0]), max(0, q[1]), min(net.width, q[2]), min(net.height, q[3])]
        if q[2] - q[0] > 6 and q[3] - q[1] > 6:
            net.paste(t.crop(q), q[:2])
    net.save(yol, "WEBP", quality=76, method=6)


def kirp(es, resim, k, yol):
    """Ürünü net afişten keser; kodun olduğu küçük parçayı kanal afişinden üstüne koyar.
    O bölge iki afişte aynı değilse hiçbir şey yapmaz, False döner."""
    net, M, (ga, gb) = es
    l, u, r, b = k["kutu"]
    l, u, r, b = l - 8, u - 8, r + 8, b + 8
    W, H = resim.size
    if benzer(ga, gb, max(0, l), max(0, u), min(W, r), min(H, b)) < .5:
        return False
    if r - l < 150:
        o = (l + r) / 2; l, r = o - 75, o + 75
    if b - u < 130:
        b = u + 130
    l, u, r, b = max(0, l), max(0, u), min(W, r), min(H, b)
    l, u, r, b = don(M, l, u, r, b)
    l, u, r, b = max(0, l), max(0, u), min(net.width, r), min(net.height, b)
    if r - l < 80 or b - u < 80:
        return False
    s = 1.6
    g, y = round((r - l) * s), round((b - u) * s)
    i = net.crop((round(l), round(u), round(r), round(b))).resize((g, y), Image.LANCZOS)
    # kod parçası
    c = k["yer"]
    T = np.array([[s, 0, -l * s], [0, s, -u * s], [0, 0, 1]]) @ M
    t = Image.fromarray(cv2.warpPerspective(np.asarray(resim), T, (g, y), flags=cv2.INTER_CUBIC, borderValue=(255, 255, 255)))
    q = cv2.perspectiveTransform(np.float32([[[c[0] - 2, c[1] - 2], [c[2] + 2, c[1] - 2], [c[2] + 2, c[3] + 2], [c[0] - 2, c[3] + 2]]]), T)[0]
    q = [round(v) for v in (q[:, 0].min(), q[:, 1].min(), q[:, 0].max(), q[:, 1].max())]
    q = [max(0, q[0]), max(0, q[1]), min(g, q[2]), min(y, q[3])]
    if q[2] - q[0] < 8 or q[3] - q[1] < 8:
        return False
    i.paste(t.crop(q), q[:2])
    ImageDraw.Draw(i).rectangle([q[0] - 3, q[1] - 3, q[2] + 2, q[3] + 2], outline=(225, 0, 0), width=3)
    i.save(yol, "WEBP", quality=76, method=6)
    return True
