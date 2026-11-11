from dotenv import load_dotenv
from fastapi import FastAPI
from pydantic import BaseModel, Field

# Must run before app.embeddings is imported: that module reads USE_HEAVY_MODELS
# at import time to decide which backends to load.
load_dotenv()

from .embeddings import backend_status, image_score, text_score  # noqa: E402
from .parser import parse_report  # noqa: E402

app = FastAPI(title="TrustFind AI Service", version="1.0.0")


class ImageCompareIn(BaseModel):
    images_a: list[str] = Field(min_length=1)
    images_b: list[str] = Field(min_length=1)


class TextCompareIn(BaseModel):
    text_a: str
    text_b: str


class ParseIn(BaseModel):
    text: str


@app.get("/health")
def health():
    return {"ok": True, "service": "trustfind-ai", **backend_status()}


@app.post("/compare-images")
def compare_images(body: ImageCompareIn):
    return image_score(body.images_a, body.images_b)


@app.post("/compare-text")
def compare_text(body: TextCompareIn):
    return text_score(body.text_a, body.text_b)


@app.post("/parse-report")
def parse(body: ParseIn):
    return parse_report(body.text)
