from __future__ import annotations

import re
from datetime import date

CATEGORIES = {
    "electronics": r"phone|mobile|laptop|earbuds|charger|tablet|फोन|मोबाइल|लैपटॉप|चार्जर",
    "wallet": r"wallet|purse|बटुआ|पर्स",
    "id-card": r"id card|aadhaar|license|student id|पहचान|आधार|कार्ड",
    "keys": r"key|keys|keychain|चाबी",
    "bag": r"bag|backpack|backpack|बैग|झोला",
    "clothing": r"jacket|hoodie|shirt|sweater|जैकेट|शर्ट",
    "jewelry": r"ring|necklace|watch|bracelet|घड़ी|अंगूठी|हार",
    "documents": r"passport|notebook|document|file|दस्तावेज|पासपोर्ट",
    "pet": r"dog|cat|puppy|kitten|कुत्ता|बिल्ली",
}

COLORS = r"black|white|red|blue|green|yellow|brown|pink|gold|silver|grey|gray|orange|purple|काला|सफेद|लाल|नीला|हरा|पीला|भूरा"

# Devanagari vowel signs are combining marks, so Python's \b treats them as
# non-word characters and "काला" never matches between \b markers. Explicit
# lookarounds keep Latin words from matching mid-token without breaking Hindi.
COLOR_RE = re.compile(rf"(?<![A-Za-z0-9])(?:{COLORS})(?![A-Za-z0-9])", re.I)


TIME_WORDS = re.compile(
    r"\s+(yesterday|today|tonight|tomorrow|this morning|this evening|last night|"
    r"कल|आज|परसों)\s*$",
    re.I,
)


def clean_location(value: str) -> str:
    """Drop a trailing time word that the location pattern greedily swallowed."""
    cleaned = TIME_WORDS.sub("", value).strip(" .,")
    return cleaned


def parse_report(text: str) -> dict:
    lower = text.lower()
    report_type = "found" if re.search(r"मिला|found|picked up|i found", lower) else "lost"
    category = "other"
    for cat, pattern in CATEGORIES.items():
        if re.search(pattern, lower, re.I):
            category = cat
            break
    color_m = COLOR_RE.search(text)
    date_m = re.search(r"\b(\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})\b", text)
    loc_m = re.search(r"(?:near|at|in|के पास|में|पर)\s+([A-Za-z\u0900-\u097F0-9 .]{3,40})", text, re.I)
    return {
        "reportType": report_type,
        "title": text.strip().split("\n")[0][:80],
        "category": category,
        "description": text.strip(),
        "color": color_m.group(0) if color_m else "",
        "incidentDate": date_m.group(1) if date_m else date.today().isoformat(),
        "locationName": clean_location(loc_m.group(1)) if loc_m else "",
        "distinguishingFeatures": "",
        "needsReview": True,
        "language": "hi" if re.search(r"[\u0900-\u097F]", text) else "en",
        "source": "local-rules",
    }
