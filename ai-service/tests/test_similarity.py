import base64
import io

from PIL import Image

from app.embeddings import backend_status, image_score, text_score


def _b64(color):
    buffer = io.BytesIO()
    Image.new("RGB", (32, 32), color).save(buffer, format="PNG")
    return base64.b64encode(buffer.getvalue()).decode()


def test_status_reports_the_backend_actually_in_use():
    # The local histogram/jaccard models are the documented default; the health
    # endpoint must not claim CLIP is loaded when it is not.
    status = backend_status()
    assert status["image_backend"] in {"clip", "histogram"}
    assert status["text_backend"] in {"sentence-transformers", "jaccard"}
    assert status["heavy_models"] is (status["image_backend"] == "clip")


def test_identical_images_score_one():
    blue = _b64((20, 60, 160))
    assert image_score([blue], [blue])["score"] == 1.0


def test_different_colours_score_lower_than_identical():
    blue = _b64((20, 60, 160))
    red = _b64((200, 30, 30))
    assert image_score([blue], [blue])["score"] > image_score([blue], [red])["score"]


def test_shared_wording_beats_unrelated_text():
    related = text_score("black leather wallet near the library", "black leather wallet library")
    unrelated = text_score("black leather wallet near the library", "blue umbrella in the canteen")
    assert related["score"] > unrelated["score"]
