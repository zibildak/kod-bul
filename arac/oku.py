"""Afiş resmindeki yazıları okur."""
import logging
import numpy as np
from PIL import Image

_motor = None


def motor():
    global _motor
    if _motor is None:
        from rapidocr import RapidOCR, LangRec, OCRVersion, ModelType
        logging.disable(logging.INFO)
        _motor = RapidOCR(params={
            "Rec.lang_type": LangRec.LATIN, "Rec.ocr_version": OCRVersion.PPOCRV5, "Rec.model_type": ModelType.MOBILE,
            "Det.limit_side_len": 3200, "Det.limit_type": "max", "Global.max_side_len": 3200,
            "Global.text_score": 0.3, "Global.use_cls": False})
    return _motor


def oku(resim, gecisler=((2, 0), (2, 90), (3, 0), (3, 90)), buyuk=None):
    """Her yazı: [metin, sol, üst, sağ, alt, güven, yatay, geçiş]; yerler afişin kendi pikselinde.
    buyuk: aynı afişin daha yüksek çözünürlüklü hâli (varsa yazı oradan okunur)."""
    W, H = resim.size
    cikti = []
    for k, rot in gecisler:
        i = (buyuk or resim).resize((int(W * k), int(H * k)), Image.LANCZOS)
        i = i.rotate(-rot, expand=True) if rot else i
        r = motor()(np.array(i)[:, :, ::-1])
        if r.boxes is None:
            continue
        for b, t, s in zip(r.boxes, r.txts, r.scores):
            xs = [float(p[0]) / k for p in b]; ys = [float(p[1]) / k for p in b]
            a = [min(xs), min(ys), max(xs), max(ys)]
            if rot:
                a = [a[1], H - a[2], a[3], H - a[0]]
            cikti.append([t] + [round(v, 1) for v in a] + [round(float(s), 3), int(not rot and a[2] - a[0] >= a[3] - a[1]), f"r{k}:{rot}"])
    return {"w": W, "h": H, "l": cikti}
