"""Afişten okunan yazılardan kod -> ürün adı listesi çıkarır."""
import re, collections, difflib

SADE = str.maketrans("ıİIğĞüÜşŞöÖçÇâÂîÎûÛíÍìÌïÏúÚóÓáÁàÀéÉèÈêÊčČ", "iiigguussooccaaiiuuiiiiiiuuooaaaaeeeeeegg")
KOD = re.compile(r"(?<!\d)1\d{6}(?!\d)")
FIYAT = re.compile(r"^[₺tT]?\d{1,3}([.]\d{3})?(,(\d{2})?)?[₺tTE€%&#:;*'.,°]{0,3}$")
ATLA = {"yeni", "urun", "yeni urun", "adet", "paket", "sadece", "haftanin", "onerileri", "bim", "aktuel",
        "bimde", "taksit", "pesin fiyatina", "kurulum", "ucretsiz", "sali", "cuma", "cumartesi", "carsamba",
        "persembe", "pazartesi", "pazar", "firsat", "indirim", "kampanya", "cesitleri", "tl", "kg", "cm",
        "firma", "yil", "1 yil", "2 yil", "3 yil", "5 yil", "firma garantilidir"}
ICINDE = ("itibaren", "stoklar", "pesin fiyat", "www.", "bimturkiye", "farkli renk", "farkli cesit", "karsilastir",
          "kalitesini", "icerigini", "aktuel urun", "yil garanti", "yil firma", "firma garanti", "garantili", "taksit", "satin al", "google play", "app store")


def sade(s):
    s = re.sub(r"[^a-z0-9.,% ]+", " ", s.translate(SADE).lower())
    return re.sub(r"\s+", " ", s).strip()


def rakamla(k):
    if sum(c.isdigit() for c in k) < 5:
        return k
    return k.translate(str.maketrans("IlİıOo", "111100"))


class P:
    def __init__(s, a):
        s.t, s.l, s.u, s.r, s.b, s.g, s.y, s.p = a
        s.x, s.o, s.h, s.w = (s.l + s.r) / 2, (s.u + s.b) / 2, s.b - s.u, s.r - s.l


def ara(a1, a2, b1, b2):
    return max(0, max(a1, b1) - min(a2, b2))


def ortak(a1, a2, b1, b2):
    return min(a2, b2) - max(a1, b1)


def kodlar(ps):
    kume = []
    for p in ps:
        t = " ".join(rakamla(k) for k in p.t.split())
        t = re.sub(r"(?<!\d)(1\d{6})(1\d{6})(?!\d)", r"\1 \2", t)
        for m in KOD.finditer(t):
            l, u, r, b = p.l, p.u, p.r, p.b
            if len(t) > 8:  # satırda başka yazı da var: kodun yaklaşık yeri
                if p.w >= p.h:
                    c = p.w / len(t); l, r = p.l + m.start() * c, p.l + m.end() * c
                else:
                    c = p.h / len(t); u, b = p.u + m.start() * c, p.u + m.end() * c
            x, y = (l + r) / 2, (u + b) / 2
            # Aynı geçişte iki ayrı kod okunduysa bunlar alt alta yazılmış iki koddur, aynı kodun iki okunuşu değil
            yakin = [k for k in kume if abs(k["x"] - x) < 12 and abs(k["y"] - y) < 12 and k["gecis"].get(p.p, m.group()) == m.group()]
            k = min(yakin, key=lambda k: (m.group() not in k["puan"], abs(k["x"] - x) + abs(k["y"] - y)), default=None)
            if not k:
                k = {"x": x, "y": y, "puan": collections.Counter(), "oy": collections.Counter(), "yer": {}, "gecis": {}}
                kume.append(k)
            k["gecis"][p.p] = m.group()
            k["puan"][m.group()] += p.g ** 3
            k["oy"][m.group()] += 1
            k["yer"].setdefault(m.group(), (l, u, r, b))
    son = {}
    for k in kume:
        kod, puan = k["puan"].most_common(1)[0]
        if kod not in son or son[kod]["guven"] < puan:
            son[kod] = {"kod": kod, "yer": k["yer"][kod], "guven": puan, "oy": k["oy"][kod],
                        "celiski": len(k["puan"]) > 1}
    return list(son.values())


def ad_olur(p, H):
    if p.u < 62 or p.b > H - 20 or p.g < .55 or p.h < 5 or p.w < p.h * .8:
        return False
    harf = sum(c.isalpha() for c in p.t)
    if harf < 2 or harf < len(p.t.replace(" ", "")) * .4:
        return False
    s = sade(p.t)
    if re.match(r"stok( adedi)?( \d|$)", s) or s.startswith("taks") or any(benzer(s, q) > .55 for q in ("pesin fiyatina 6 taksit", "pesin fiyatina")) \
            or any(benzer(s, q) > .75 for q in ("farkli cesitlerde", "farkli renklerde", "piller dahildir", "taksit")):
        return False
    return s.replace("'", "") not in ATLA and not any(i in s for i in ICINDE) and not KOD.search(rakamla(p.t))


def obekle(ps):
    """Alt alta, aynı boyda ve hizalı satırları bir ürün adı öbeğinde toplar."""
    ob = []
    for p in sorted(ps, key=lambda p: p.u):
        en, eb = None, 99
        for o in ob:
            s = o[-1]; h = min(s.h, p.h); bos = p.u - s.b
            if bos < -.6 * h or bos > .6 * h or max(s.h, p.h) > 1.7 * h:
                continue
            if ortak(s.l, s.r, p.l, p.r) < .5 * min(s.w, p.w):
                continue
            if not (abs(s.l - p.l) < 1.5 * h or abs(s.x - p.x) < 1.5 * h or abs(s.r - p.r) < 1.2 * h):
                continue
            if abs(bos) < eb:
                en, eb = o, abs(bos)
        if en is None:
            ob.append([p])
        else:
            en.append(p)
    return ob


def adi_yaz(o):
    """Öbekteki satırlardan adı kurar; küçük yazılı açıklama satırlarını atar."""
    boy = sorted((p.h for p in o), reverse=True)[:3]
    boy = boy[min(1, len(boy) - 1)]
    ad = []
    for p in o:
        if ad and (p.h < boy * .74 or re.match(r"^\s*[-•·*.]", p.t)):
            continue
        ad.append(p.t.strip(" -•·*"))
    return " ".join(ad)[:110]


def ayiricilar(resim):
    """Ürünleri ayıran dikey noktalı çizgiler: [(x, üst, alt)]."""
    import numpy as np
    a = np.asarray(resim.convert("L")).astype("int16")
    H, W = a.shape
    cizgi = []
    for y in range(60, H - 60, 15):
        w = a[y:y + 45]
        zemin = np.median(w, axis=0)
        duz = (np.abs(w - zemin) < 7).mean(0)
        for x in range(8, W - 8):
            z = (zemin[x - 3] + zemin[x + 3]) / 2
            if z < 190 or duz[x - 3] < .9 or duz[x + 3] < .9 or abs(zemin[x - 3] - zemin[x + 3]) > 8:
                continue
            k = w[:, x] < z - 8
            if .2 <= k.mean() <= .88 and np.abs(np.diff(k.astype(int))).sum() >= 8:  # nokta nokta
                cizgi.append((x, y, y + 45))
    return cizgi


def benzer(a, b):
    return difflib.SequenceMatcher(None, a, b).ratio()


def coz(veri, sozluk=None, resim=None, uzak=170):
    cizgi = ayiricilar(resim) if resim is not None else []
    W, H = veri["w"], veri["h"]
    ps = [P(a) for a in veri["l"]]
    ks = kodlar(ps)
    yatay = [p for p in ps if p.p == "r2:0" and p.w >= p.h * .6]
    fiyat = [p for p in yatay if p.h >= 9 and FIYAT.match(p.t.replace(" ", "")) and not KOD.search(rakamla(p.t))]
    gr = []
    for o in obekle([p for p in yatay if ad_olur(p, H)]):
        g = {"l": min(p.l for p in o), "u": min(p.u for p in o), "r": max(p.r for p in o), "b": max(p.b for p in o),
             "o": o, "h": sum(p.h for p in o) / len(o)}
        metin = " ".join(p.t for p in o)
        kel = [sade(k) for k in re.findall(r"[^\W\d_]{3,}", metin)]
        g["bil"] = sum(len(k) for k in kel if sozluk is None or k in sozluk) / max(1, sum(map(len, kel)))
        if not kel:
            continue
        g["f"], ed = None, 60 * max(1, g["h"] / 11)
        for f in fiyat:
            d = ara(g["l"], g["r"], f.l, f.r) + ara(g["u"], g["b"], f.u, f.b) + (40 if f.o < g["u"] else 0)
            if d < ed:
                g["f"], ed = f, d
        g["fd"] = ed / max(1, g["h"] / 11)
        g["ad"] = adi_yaz(o)
        g["net"] = sum(p.g * len(p.t) for p in o) / sum(len(p.t) for p in o)  # adın ne kadar net okunduğu
        gr.append(g)
    # Bir fiyata birden çok öbek düşerse en yakın ve en bilinen olan asıl addır
    asil = {}
    for g in gr:
        if g["f"] is not None:
            i = id(g["f"]); p = g["fd"] + (1 - g["bil"]) * 60 + (45 if re.match(r"^\s*[-•·*.]", g["o"][0].t) else 0) - min(12, g["h"]) * 5
            if i not in asil or p < asil[i][0]:
                asil[i] = (p, g)
    ana = [g for _, g in asil.values()]
    for k in ks:
        l, u, r, b = k["yer"]; x, y = (l + r) / 2, (u + b) / 2
        def uz(g):
            f = g["f"]
            R, L = max(g["r"], f.r), min(g["l"], f.l)
            dx = ara(L, R, x, x) * 1.2
            ust = g["u"] - y  # ürün resmi ve kodu adın altında ya da yanında olur
            dy = (ust * 2 if ust < 8 else 60 + ust * 5) if ust > 0 else max(0, y - g["b"]) * .7
            gx = min(max(x, g["l"]), g["r"]) if g["l"] <= x <= g["r"] else (g["l"] + g["r"]) / 2
            bol = any(min(x, gx) + 2 < c < max(x, gx) - 2 and o - 15 <= y <= q + 15 for c, o, q in cizgi)
            return (dx * dx + dy * dy) ** .5 + (120 if bol else 0)
        k["aday"] = sorted((uz(g), n) for n, g in enumerate(ana))[:4]
        k["grup"] = k["aday"][0][1] if k["aday"] and k["aday"][0][0] < uzak else None
        k["ust"] = k["grup"] is not None and b < ana[k["grup"]]["u"] + 4 and ortak(l, r, ana[k["grup"]]["l"], ana[k["grup"]]["r"]) > 0  # kod, düştüğü adın tam üstünde
    # Kendi kodu olan ürünün hemen üstünde kalan kod, aslında üst sıradaki ürünün altındaki koddur
    for k in ks:
        if not k["ust"] or not any(q["grup"] == k["grup"] and not q["ust"] for q in ks):
            continue
        l, u, r, b = k["yer"]
        ustteki = next((n for d, n in k["aday"][1:] if d < 115 and ana[n]["b"] < u and ana[n]["l"] - 15 < (l + r) / 2 < ana[n]["r"] + 15), None)
        if ustteki is not None:
            k["grup"], k["ust"] = ustteki, False
    # Kodsuz kalan ürün, birden çok kodu olan komşusundan kendine yakın kodu alır
    for n in range(len(ana)):
        if any(k["grup"] == n for k in ks):
            continue
        en = None
        for k in ks:
            if k["grup"] is None or sum(q["grup"] == k["grup"] for q in ks) < 2:
                continue
            d = next((d for d, m in k["aday"] if m == n), None)
            if d is not None and d < 115 and d < k["aday"][0][0] * 2.2 + 25:
                fark = d - k["aday"][0][0]
                if en is None or fark < en[0]:
                    en = (fark, k)
        if en:
            en[1]["grup"] = n
    for k in ks:
        l, u, r, b = k["yer"]
        k["ad"], k["net"], k["kutu"], k["uzak"] = "", 0, [l, u, r, b], 999
        if k["grup"] is not None:
            g = ana[k["grup"]]; f = g["f"]
            k["ad"], k["net"] = g["ad"], g["net"]
            k["uzak"] = round(next(d for d, m in k["aday"] if m == k["grup"]))
            k["kutu"] = [min(l, g["l"], f.l), min(u, g["u"], f.u), max(r, g["r"], f.r), max(b, g["b"], f.b)]
    return ks, ana
