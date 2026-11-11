"""Local image/text similarity.

Default backend uses histograms and token overlap so the app runs without GPU
or paid AI credentials. Set USE_HEAVY_MODELS=true and install
sentence-transformers + transformers + torch to use CLIP / MiniLM.
"""

from __future__ import annotations

import hashlib
import io
import os
from typing import Iterable

import numpy as np
from PIL import Image

HEAVY = os.getenv("USE_HEAVY_MODELS", "false").lower() == "true"
_clip = None
_text = None


def _load_heavy():
    global _clip, _text
    if not HEAVY:
        return
    try:
        from sentence_transformers import SentenceTransformer

        _text = SentenceTransformer(os.getenv("TEXT_MODEL", "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"))
        _clip = SentenceTransformer(os.getenv("IMAGE_MODEL", "clip-ViT-B-32"))
    except Exception as exc:  # pragma: no cover - optional dependency
        print("Heavy models unavailable, using local embeddings:", exc)
        _clip = None
        _text = None


_load_heavy()


def decode_image(b64: str) -> Image.Image:
    import base64

    raw = base64.b64decode(b64)
    return Image.open(io.BytesIO(raw)).convert("RGB")


def local_image_vector(image: Image.Image) -> np.ndarray:
    small = image.resize((32, 32))
    arr = np.asarray(small, dtype=np.float32) / 255.0
    hist_r, _ = np.histogram(arr[:, :, 0], bins=16, range=(0, 1))
    hist_g, _ = np.histogram(arr[:, :, 1], bins=16, range=(0, 1))
    hist_b, _ = np.histogram(arr[:, :, 2], bins=16, range=(0, 1))
    hist = np.concatenate([hist_r, hist_g, hist_b]).astype(np.float32)
    hist /= hist.sum() + 1e-6
    mean = arr.mean(axis=(0, 1))
    return np.concatenate([hist, mean])


def cosine(a: np.ndarray, b: np.ndarray) -> float:
    denom = float(np.linalg.norm(a) * np.linalg.norm(b)) + 1e-8
    return float(np.dot(a, b) / denom)


def image_score(images_a: Iterable[str], images_b: Iterable[str]) -> dict:
    if _clip is not None:
        try:
            pil_a = [decode_image(x) for x in images_a]
            pil_b = [decode_image(x) for x in images_b]
            ea = _clip.encode(pil_a, convert_to_numpy=True)
            eb = _clip.encode(pil_b, convert_to_numpy=True)
            score = max(cosine(x, y) for x in ea for y in eb)
            return {"score": max(0.0, min(1.0, (score + 1) / 2)), "backend": "clip"}
        except Exception as exc:
            print("CLIP failed:", exc)

    vecs_a = [local_image_vector(decode_image(x)) for x in images_a]
    vecs_b = [local_image_vector(decode_image(x)) for x in images_b]
    score = max(cosine(a, b) for a in vecs_a for b in vecs_b)
    # cosine of histograms is usually 0.6-1.0; stretch slightly
    norm = max(0.0, min(1.0, (score - 0.5) / 0.5))
    return {"score": round(norm, 4), "backend": "histogram"}


def tokenize(text: str) -> set[str]:
    return {t for t in "".join(ch.lower() if ch.isalnum() else " " for ch in text).split() if len(t) > 1}


def text_score(text_a: str, text_b: str) -> dict:
    if _text is not None:
        try:
            ea, eb = _text.encode([text_a, text_b], convert_to_numpy=True)
            score = (cosine(ea, eb) + 1) / 2
            return {"score": round(float(score), 4), "backend": "sentence-transformers"}
        except Exception as exc:
            print("text model failed:", exc)
    sa, sb = tokenize(text_a), tokenize(text_b)
    if not sa and not sb:
        return {"score": 0.0, "backend": "jaccard"}
    inter = len(sa & sb)
    union = len(sa | sb)
    return {"score": round(inter / union, 4), "backend": "jaccard"}


def fingerprint(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()[:16]


def backend_status() -> dict:
    """Report which models are actually loaded instead of claiming the heavy ones."""
    return {
        "heavy_requested": HEAVY,
        "heavy_models": _clip is not None and _text is not None,
        "image_backend": "clip" if _clip is not None else "histogram",
        "text_backend": "sentence-transformers" if _text is not None else "jaccard",
    }
