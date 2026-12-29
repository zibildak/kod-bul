"""Yanlış okunmuş ürün adı kelimelerini sözlükten düzeltir."""
import re
from collections import defaultdict
from eslestir import sade

OLCU = {"g": "g", "gr": "g", "kg": "kg", "ml": "ml", "mi": "ml", "mt": "ml", "m": "m", "cm": "cm", "mm": "mm", "l": "L", "lt": "L", "w": "W", "v": "V"}


def uzaklik(a, b, sinir):
    if abs(len(a) - len(b)) > sinir:
        return 99
    o = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        y = [i]
        for j, z in enumerate(b, 1):
            y.append(min(o[j] + 1, y[-1] + 1, o[j - 1] + (x != z)))
        if min(y) > sinir:
            return 99
        o = y
    return o[-1]


def bas(k):
    """Kelimeyi Türkçe kurala göre Baş Harfi Büyük yazar."""
    k = k.replace("I", "ı").replace("İ", "i").lower().replace("i̇", "i")
    return ("İ" if k[0] == "i" else k[0].upper()) + k[1:] if k else k


class Duzelt:
    def __init__(s, yol):
        s.yaz, s.sik, s.boy, s.sonuc = {}, {}, defaultdict(list), {}
        for l in open(yol, encoding="utf8"):
            p = l.rstrip("\n").split("\t")
            if len(p) < 2:
                continue
            if len(p) > 2:  # bilinen yanlış okunuş -> doğrusu
                s.yaz[p[2]] = p[0]
                continue
            a = sade(p[0])
            if int(p[1]) < 0:  # gerçek bir Türkçe kelime: olduğu gibi kalsın, düzeltmede hedef olmasın
                s.yaz.setdefault(a, p[0])
                continue
            s.yaz[a], s.sik[a] = p[0], int(p[1])
            s.boy[len(a)].append(a)
        s.bilinen = set(s.yaz)

    def bol(s, a):
        """Bitişik okunmuş kelimeleri ayırır: 'kakaolufindik' -> kakaolu + findik."""
        if not a:
            return []
        for n in range(len(a), 2, -1):
            if s.sik.get(a[:n], 0) >= (8 if n > 3 else 60):
                k = s.bol(a[n:])
                if k is not None:
                    return [a[:n]] + k
        return None

    def kelime(s, k):
        a = sade(k)
        if a in s.yaz:
            return s.yaz[a]
        if len(a) < 4:
            return None
        if a not in s.sonuc:
            sinir = 1 if len(a) < 8 else 2 if len(a) < 13 else 3
            en = (99, 0, None)
            for n in range(len(a) - sinir, len(a) + sinir + 1):
                for b in s.boy.get(n, ()):
                    d = uzaklik(a, b, sinir)
                    if d < 99:
                        en = min(en, (d - min(s.sik[b], 200) / 400, 0, b))
            s.sonuc[a] = en[2]
        return s.yaz.get(s.sonuc[a])

    def __call__(s, metin, net=False):
        """net: yazı net bir ekran görüntüsünden okundu; sözlükte olmayan kelime benzerine çevrilmez,
        yalnız düşmüş harfi tamamlanır (Çamaır -> Çamaşır)."""
        cikti = []
        for k in re.sub(r"(?<=[^\W\d_]{3})(?=\d)", " ", metin).split():
            c = re.sub(r"^[^\w]+|[^\w.%+)]+$", "", k)
            if not c:
                continue
            m = re.fullmatch(r"(\d[\d.,xX*×+-]*)?\s*([^\W\d_]{1,2})\.?", c)
            if m and sade(m[2]) in OLCU and (m[1] or (cikti and re.search(r"\d$", cikti[-1]))):
                cikti.append((m[1] + " " if m[1] else "") + OLCU[sade(m[2])])
                continue
            if re.search(r"\d", c):
                cikti.append(re.sub(r"(\d)[×*](\d)", r"\1x\2", c))
                continue
            h = re.sub(r"[^\w'-]", "", c)
            y = s.kelime(h)
            if net and y and sade(h) not in s.yaz:
                i = iter(sade(y))
                if len(sade(y)) <= len(sade(h)) or not all(x in i for x in sade(h)):
                    y = None
            b = s.bol(sade(h)) if len(h) >= 9 and sade(h) not in s.yaz else None
            if b and len(b) > 1:
                cikti += [s.yaz[i] for i in b]
            elif y:
                cikti.append(y)
            elif len(h) >= (3 if net else 4) and len(cikti) < (9 if net else 5):  # uzun adın sonundaki tanınmayan parçalar okuma hatasıdır
                cikti.append(bas(h))
            elif sade(h) in ("ve", "ile", "el", "li", "lu", "su", "cay", "un", "tv", "wc", "led", "usb"):
                cikti.append(bas(h) if sade(h) not in ("ve", "ile") else sade(h))
        # Art arda aynı kelime ve sonda kalan anlamsız sayı temizliği
        son = [k for i, k in enumerate(cikti) if i == 0 or sade(k) != sade(cikti[i - 1])]
        while son and re.fullmatch(r"\d{1,2}", son[-1]):
            son.pop()
        return " ".join(son)
