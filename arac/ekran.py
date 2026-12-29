"""Telefondan gelen afiş ekran görüntülerini okur, kodları kodlar.json dosyasına ekler.
Kullanım: python arac/ekran.py <görüntü klasörü>"""
import datetime as dt, hashlib, json, re, sys
from pathlib import Path
import cv2, numpy as np
from PIL import Image
import guncelle as g, hd
from duzelt import Duzelt
from eslestir import KOD, rakamla, sade

BOY = 800  # kanal afişlerinin boyu; eşleştirme ölçüleri buna göre
KODBOY = 12.5  # kanal afişinde kod yazısının boyu
AYLAR = {sade(a): n for a, n in g.AY.items()}


def en_uzun(dolu, bosluk):
    """Aradaki kısa boşlukları yok sayıp en uzun dolu aralığı verir."""
    en, bas, son = (0, 0), None, None
    for i, d in enumerate(dolu):
        if not d:
            continue
        if bas is None or i - son > bosluk:
            bas = i
        son = i
        if son + 1 - bas > en[1] - en[0]:
            en = (bas, son + 1)
    return en


def afis_kes(im):
    """Ekran görüntüsünden afişi ayırır (üst çubuk, uygulama çubuğu ve kenar boşlukları gider)."""
    a = np.asarray(im.convert("RGB")).astype("int16")
    H, W = a.shape[:2]
    def dolu(x, eksen):  # satır/sütun düz renk mi
        orta = np.median(x, axis=eksen, keepdims=True)
        return (np.abs(x - orta).max(2) > 24).mean(eksen) > .02
    u, b = en_uzun(dolu(a, 1), H // 10)
    if b - u < H * .3:
        return im
    l, r = en_uzun(dolu(a[u:b], 0), W // 12)
    return im.crop((l, u, r, b)) if r - l > W * .4 else im


def tarih_bul(ham, bugun):
    """Afişin başlığındaki '29 Aralık'tan itibaren' yazısı -> 2026-12-29"""
    for t, l, u, *_ in sorted(ham["l"], key=lambda x: x[2]):
        if u > ham["h"] * .16:
            break
        m = re.search(r"(\d{1,2}) ?([a-z]{4,})", sade(t))
        ay = m and next((a for a in AYLAR if m[2].startswith(a)), None)
        if not ay:
            continue
        aday = []
        for y in (bugun.year - 1, bugun.year, bugun.year + 1):
            try:
                aday.append(dt.date(y, AYLAR[ay], int(m[1])))
            except ValueError:
                pass
        if aday:
            return min(aday, key=lambda d: abs((d - bugun).days)).isoformat()
    return None


def yerlestir(buyuk, afisler):
    """Görüntü afişin yalnız bir parçasıysa bile BİM sitesindeki afişle eşleştirip tam afişteki yerine koyar.
    (küçük, büyük, (net afiş, dönüşüm, griler)) ya da None"""
    if afisler.l is None:
        afisler.yukle()
    o = min(1, 1500 / max(buyuk.size))
    ka, da = hd._iz(buyuk.resize((round(buyuk.width * o), round(buyuk.height * o)), Image.LANCZOS))
    en = (0, None, None)
    for im, kb, db in afisler.l if da is not None and len(da) > 1 else ():
        if db is None or len(db) < 2:
            continue
        e = [p[0] for p in cv2.FlannBasedMatcher({"algorithm": 1, "trees": 4}, {"checks": 32}).knnMatch(da, db, k=2)
             if len(p) == 2 and p[0].distance < .7 * p[1].distance]
        if len(e) < 40:
            continue
        M, ic = cv2.findHomography(np.float32([ka[m.queryIdx].pt for m in e]) / o, np.float32([kb[m.trainIdx].pt for m in e]) * 1.6, cv2.RANSAC, 4)
        n = int(ic.sum()) if M is not None else 0
        if n > en[0]:
            en = (n, im, M)
    n, im, M = en
    if n < 80:
        return None
    k = BOY / im.height
    W = round(im.width * k)
    def ser(kat):
        T = np.diag([k * kat, k * kat, 1.]) @ M
        return Image.fromarray(cv2.warpPerspective(np.asarray(buyuk), T, (W * kat, BOY * kat), flags=cv2.INTER_AREA, borderValue=(255, 255, 255)))
    kucuk, G = ser(1), np.diag([1 / k, 1 / k, 1.])
    dolu = cv2.warpPerspective(np.full((buyuk.height, buyuk.width), 255, "uint8"), np.diag([k, k, 1.]) @ M, (W, BOY)) > 250
    ga, gb = hd._gri(kucuk), hd._gri(im.resize((W, BOY), Image.LANCZOS))
    p = [hd.benzer(ga, gb, W * x / 5, BOY * y / 8, W * (x + 1) / 5, BOY * (y + 1) / 8) for y in range(8) for x in range(5)
         if dolu[BOY * y // 8:BOY * (y + 1) // 8, W * x // 5:W * (x + 1) // 5].all()]
    if len(p) < 3 or np.median(p) < .6:  # üst başlık her afişte aynı; içerik de tutmalı
        return None
    return kucuk, ser(3), (im, G, (ga, gb))


def kod_boyu(ham):
    h = [min(a[3] - a[1], a[4] - a[2]) for a in ham["l"] if KOD.fullmatch(rakamla(a[0].strip()))]
    return float(np.median(h)) if h else 0


def oku_ekran(im, bugun, afisler=None):
    """(küçük afiş, okunan yazılar, tarih, net afiş ya da None)"""
    from oku import oku
    buyuk = afis_kes(im.convert("RGB"))
    y = yerlestir(buyuk, afisler) if afisler else None
    if y:
        kucuk, buyuk, es = y
        ham = oku(kucuk, buyuk=buyuk)
        gun = tarih_bul(ham, bugun)
        if not gun:  # başlık görüntüde yok: tarihi sitedeki afişin başlığından al
            ust = es[0].crop((0, 0, es[0].width, es[0].height // 6))
            h = oku(ust, ((1, 0), (2, 0)))
            gun = tarih_bul({"l": h["l"], "h": es[0].height}, bugun)
        return kucuk, ham, gun, es
    boy = BOY
    for _ in range(2):
        kucuk = buyuk.resize((round(buyuk.width * boy / buyuk.height), boy), Image.LANCZOS)
        ham = oku(kucuk, buyuk=buyuk)
        h, gun = kod_boyu(ham), tarih_bul(ham, bugun)
        # Yakınlaştırılmış parça: yazılar kanal afişindeki boya gelsin diye küçült
        if gun or not h or .75 < h / KODBOY < 1.35:
            break
        boy = max(150, round(boy * KODBOY / h))
    return kucuk, ham, gun, None


def main(klasor):
    urunler = json.load(open(g.KOK / "veri/urunler.json", encoding="utf8"))
    islenen = set(json.load(open(g.KOK / "veri/islenen.json", encoding="utf8")))
    sy = g.KOK / "veri/ekran.json"  # telefon sonucu buradan öğrenir: {görüntü: [gün ya da neden, kod sayısı]}
    sonuc = json.load(open(sy, encoding="utf8")) if sy.exists() else {}
    duz, afisler = Duzelt(g.KOK / "veri/sozluk.txt"), hd.Afisler(g.getir)
    bugun = (dt.datetime.now(dt.timezone.utc) + dt.timedelta(hours=3)).date()
    once = None
    for yol in sorted(p for p in Path(klasor).rglob("*") if p.suffix.lower() in (".jpg", ".jpeg", ".png", ".webp")):
        no = "e" + hashlib.sha1(yol.read_bytes()).hexdigest()[:12]
        if no in islenen:
            continue
        try:
            resim, ham, gun, es = oku_ekran(Image.open(yol), bugun, afisler)
            kod = {m for a in ham["l"] for m in KOD.findall(rakamla(a[0]))}
            gun = gun or once  # aynı seferde alınmış önceki sayfanın günü
            if not kod or not gun:
                sonuc[no] = ["kod görünmüyor" if not kod else "afiş tarihi görünmüyor", 0]
            else:
                once = gun
                g.isle(resim, ham, gun, urunler, duz, es, no, net_yazi=True)
                sonuc[no] = [gun, sum(k in urunler for k in kod)]
        except Exception as e:
            print(no, "HATA", repr(e), flush=True)
            sonuc[no] = ["okuma hatası", 0]
        islenen.add(no)
        print(no, *sonuc[no], "net" if sonuc[no][1] and es else "", flush=True)
    g.yaz(urunler)
    json.dump(sorted(islenen), open(g.KOK / "veri/islenen.json", "w", encoding="utf8"))
    json.dump(dict(list(sonuc.items())[-60:]), open(sy, "w", encoding="utf8"), ensure_ascii=False)
    print("toplam ürün", len(urunler))


if __name__ == "__main__":
    main(sys.argv[1])
