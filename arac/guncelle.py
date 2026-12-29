"""Kanala yeni konan afişleri bulur, okur ve kodlar.json dosyasını yeniler."""
import datetime as dt, difflib, html, io, json, os, re, sys, time, urllib.request
from pathlib import Path
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(__file__))
from eslestir import coz, sade
from duzelt import Duzelt
import hd

KOK = Path(__file__).resolve().parent.parent
KANAL = "https://t.me/s/bimartikel"
AY = {a: i + 1 for i, a in enumerate("OCAK ŞUBAT MART NİSAN MAYIS HAZİRAN TEMMUZ AĞUSTOS EYLÜL EKİM KASIM ARALIK".split())}


def getir(u):
    for n in range(4):
        try:
            return urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0"}), timeout=40).read()
        except Exception:
            if n == 3:
                raise
            time.sleep(5 * (n + 1))


def tarih(yazi, gonderi):
    """'13 ARALIK 2026' -> 2026-12-13. Yıl yanlış yazılmışsa gönderi gününe en yakın yılı alır."""
    g = dt.date.fromisoformat(gonderi)
    m = re.search(r"(\d{1,2})\s*([A-ZÇĞİÖŞÜ]+)", yazi.upper())
    if not m or m[2] not in AY:
        return gonderi
    t = []
    for y in (g.year - 1, g.year, g.year + 1):
        try:
            t.append(dt.date(y, AY[m[2]], int(m[1])))
        except ValueError:
            pass
    return min(t, key=lambda d: abs((d - g).days)).isoformat() if t else gonderi


def gonderiler(sayfa):
    for b in sayfa.split("tgme_widget_message_wrap")[1:]:
        p = re.search(r'data-post="[^"/]+/(\d+)"', b)
        d = re.search(r'datetime="([^"]+)"', b)
        if not p or not d:
            continue
        x = re.search(r"js-message_text[^>]*>(.*?)</div>", b, re.S)
        yazi = html.unescape(re.sub("<[^>]+>", " ", x[1])) if x else ""
        yield int(p[1]), tarih(yazi, d[1][:10]), re.findall(r"photo_wrap[^>]*?background-image:url\('([^']+)'", b)


def kirp(resim, k, yol):
    """Ürünün afişteki yerini keser, kodu kırmızı çerçeveyle işaretler."""
    W, H = resim.size
    l, u, r, b = k["kutu"]
    l, u, r, b = l - 8, u - 8, r + 8, b + 8
    for en, boy in ((150, 130),):
        if r - l < en:
            o = (l + r) / 2; l, r = o - en / 2, o + en / 2
        if b - u < boy:
            b = u + boy
    l, u, r, b = max(0, l), max(0, u), min(W, r), min(H, b)
    s = 2
    i = resim.crop((round(l), round(u), round(r), round(b)))
    i = i.resize((i.width * s, i.height * s), Image.LANCZOS)
    c = k["yer"]
    ImageDraw.Draw(i).rectangle([(c[0] - l) * s - 5, (c[1] - u) * s - 4, (c[2] - l) * s + 5, (c[3] - u) * s + 4], outline=(225, 0, 0), width=3)
    i.save(yol, "WEBP", quality=62, method=6)


NET = .77  # bundan düşük güvenle okunan adlar sayfada "net okunamadı" diye işaretlenir


def puan(k):
    return (k["oy"] >= 2) * 2 + min(k["guven"], 2) + (2 if k["ad"] else 0) - k["uzak"] / 100 - (1 if k["celiski"] else 0) - (1.5 if k["supheli"] else 0) - (2 if k["net"] < NET else 0)


def ayni(a, b):
    return difflib.SequenceMatcher(None, sade(a), sade(b)).ratio() > .6


def resimle(es, resim, k, eski):
    """Ürün resmini yazar; BİM sitesindeki net afiş bulunduysa oradan (1), yoksa kanal afişinden (0)."""
    yol = KOK / "resim" / (k["kod"] + ".webp")
    if es and hd.kirp(es, resim, k, yol):
        return 1
    if eski and eski.get("n") and yol.exists():  # eldeki net resmi bulanıkla ezme
        return 1
    kirp(resim, k, yol)
    return 0


def isle(resim, ham, gun, urunler, duz, es, no, net_yazi=False):
    """Afişteki ürünleri kaydeder; net afiş yoksa sonra netleştirmek için kodların yerini de döndürür."""
    ks, _ = coz(ham, duz.bilinen, resim, 260 if net_yazi else 170)
    # Aynı ada hem yakın hem uzak kod düştüyse uzaktaki büyük ihtimalle başka ürünündür
    for k in ks:
        uz = [q["uzak"] for q in ks if q["grup"] is not None and q["grup"] == k["grup"]]
        k["supheli"] = k["uzak"] > 100 or (k["uzak"] > 60 and k["uzak"] > 2 * min(uz) + 15)
    n, dosya = 0, no + ("" if es else "k")  # k: kanal afişi
    (KOK / "afis").mkdir(exist_ok=True)
    hd.afis(es, resim, ks, KOK / "afis" / (dosya + ".webp"))
    for k in ks:
        ad = duz(k["ad"], net_yazi)
        # Tek sefer, düşük güvenle okunmuş ya da adı bulunamamış kodu hiç yazma
        if not ad or (k["oy"] == 1 and k["guven"] < .35):
            continue
        eski = urunler.get(k["kod"])
        p = puan(k)
        gunler = sorted({gun, *(eski.get("g", [eski["t"]]) if eski else [])}, reverse=True)  # ürünün çıktığı bütün afişler
        if eski:
            eski["g"] = gunler
        temiz = net_yazi and gun >= eski["t"] and k["uzak"] < 150 and k["net"] >= .9 if eski else False  # net görüntü eski bulanık okumayı ezer
        if eski and not temiz and (eski["p"] > p + 1 or (eski["t"] > gun and eski["p"] >= p - 1)):
            if gun >= eski["t"] and ayni(ad, eski["a"]):
                eski["f"] = [dosya, *hd.yeri(es, resim, k)]
                if es and hd.kirp(es, resim, k, KOK / "resim" / (k["kod"] + ".webp")):
                    eski["n"] = 1
            eski["t"] = max(eski["t"], gun)
            continue
        net = resimle(es, resim, k, eski if eski and ayni(ad, eski["a"]) else None)
        urunler[k["kod"]] = {"a": ad, "t": gunler[0], "g": gunler, "p": round(p, 2),
                             "s": int(bool(k["oy"] == 1 and k["guven"] < .8 or k["celiski"] or k["supheli"]
                                      or (p < 5 and not re.match("1(50|6[0-4]|7[01])", k["kod"])))) + 2 * (k["net"] < NET), **({"n": 1} if net else {}), "f": [dosya, *hd.yeri(es, resim, k)]}
        n += 1
    return n, [] if es else [[k["kod"], k["kutu"], k["yer"]] for k in ks]


def ayikla(urunler):
    """Aynı ürünün bir rakamı yanlış okunmuş şüpheli kopyalarını siler (son rakam farkı gerçek çeşit olabilir)."""
    iyi = {}
    for k, v in urunler.items():
        if not v["s"] & 1:
            iyi.setdefault((sade(v["a"]), v["t"]), []).append(k)
    for k in [k for k, v in urunler.items() if v["s"] & 1]:
        for i in iyi.get((sade(urunler[k]["a"]), urunler[k]["t"]), ()):
            if k[-1] == i[-1] and sum(a != b for a, b in zip(k, i)) == 1:
                del urunler[k]
                (KOK / "resim" / (k + ".webp")).unlink(missing_ok=True)
                break


def yaz(urunler):
    ayikla(urunler)
    sabit = json.load(open(KOK / "veri/sabit.json", encoding="utf8"))
    tarihler = sorted({g for v in urunler.values() for g in v["g"]}, reverse=True)
    sira = {g: i for i, g in enumerate(tarihler)}
    liste = [[k, v["a"], v["t"], 1 + v.get("n", 0), v["s"], [sira[g] for g in v["g"]], *([v["f"]] if "f" in v else [])] for k, v in urunler.items()]
    liste += [[k, a, "", 0, 0, []] for k, a in sabit if k not in urunler]
    liste.sort(key=lambda x: (x[2], x[4] < 2, x[0]), reverse=True)  # yeni afiş önce, adı net olmayanlar o afişin sonunda
    bugun = (dt.datetime.now(dt.timezone.utc) + dt.timedelta(hours=3)).date().isoformat()
    son = max((v["t"] for v in urunler.values()), default="")
    json.dump({"kontrol": bugun, "sonAfis": son, "tarihler": tarihler, "urunler": liste}, open(KOK / "kodlar.json", "w", encoding="utf8"),
              ensure_ascii=False, separators=(",", ":"))
    json.dump(urunler, open(KOK / "veri/urunler.json", "w", encoding="utf8"), ensure_ascii=False, indent=0)


def main():
    from oku import oku
    urunler = json.load(open(KOK / "veri/urunler.json", encoding="utf8"))
    islenen = set(json.load(open(KOK / "veri/islenen.json", encoding="utf8")))
    duz = Duzelt(KOK / "veri/sozluk.txt")
    afisler = hd.Afisler(getir)
    by = KOK / "veri/hdbekler.json"  # net hâli daha siteye konmamış afişler: {gönderi: [gün, [[kod, kutu, yer], ...]]}
    bekler = json.load(open(by, encoding="utf8")) if by.exists() else {}
    sinir = (dt.date.today() - dt.timedelta(days=2)).isoformat()
    bekler = {a: b for a, b in bekler.items() if b[0] >= sinir}
    # Son sayfadan geriye, tanıdık bir sayfaya rastlayana kadar git
    once, yeni, adres = None, [], {}
    for _ in range(6):
        g = list(gonderiler(getir(KANAL + (f"?before={once}" if once else "")).decode("utf8", "ignore")))
        if not g:
            if once is None:
                sys.exit("Kanal sayfası okunamadı")
            break
        adres.update({f"{p}_{i}": u for p, _, us in g for i, u in enumerate(us)})
        y = [(p, i, t, u) for p, t, us in g for i, u in enumerate(us) if f"{p}_{i}" not in islenen]
        yeni += y
        once = min(p for p, _, _ in g)
        if not y or once <= 1:
            break
    hata = 0
    for p, i, t, u in sorted(yeni):
        try:
            resim = Image.open(io.BytesIO(getir(u))).convert("RGB")
            es = afisler.bul(resim)
            n, kalan = isle(resim, oku(resim), t, urunler, duz, es, f"{p}_{i}")
            if kalan and t >= sinir:
                bekler[f"{p}_{i}"] = [t, kalan]
            islenen.add(f"{p}_{i}")
            print(p, i, t, n, "kod", "net" if es else "kanal resmi", flush=True)
        except Exception as e:  # bir afiş bozuksa ötekiler kalmasın; sonraki turda yine denenir
            hata += 1
            print(p, i, "HATA", repr(e), flush=True)
    simdi = {f"{p}_{i}" for p, i, _, _ in yeni}
    for a in [a for a in bekler if a in adres and a not in simdi]:
        try:
            resim = Image.open(io.BytesIO(getir(adres[a]))).convert("RGB")
            es = afisler.bul(resim)
            if not es:
                continue
            ks = [{"kod": x, "kutu": y, "yer": z} for x, y, z in bekler.pop(a)[1]]
            hd.afis(es, resim, ks, KOK / "afis" / (a + ".webp"))
            (KOK / "afis" / (a + "k.webp")).unlink(missing_ok=True)
            for k in ks:
                kod = k["kod"]
                if urunler.get(kod, {}).get("f", [""])[0] != a + "k":
                    continue
                urunler[kod]["f"] = [a, *hd.yeri(es, resim, k)]
                if hd.kirp(es, resim, k, KOK / "resim" / (kod + ".webp")):
                    urunler[kod]["n"] = 1
            print(a, "resimleri netleşti", flush=True)
        except Exception as e:
            print(a, "netleşmedi", repr(e), flush=True)
    json.dump(bekler, open(by, "w", encoding="utf8"), default=float)
    yaz(urunler)
    json.dump(sorted(islenen), open(KOK / "veri/islenen.json", "w", encoding="utf8"))
    print("yeni afiş", len(yeni), "hata", hata, "toplam ürün", len(urunler))
    if yeni and hata == len(yeni):
        sys.exit(1)


if __name__ == "__main__":
    main()
