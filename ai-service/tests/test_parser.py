from app.parser import parse_report


def test_english_lost_phone():
    result = parse_report("I lost a black phone near Central Library yesterday")
    assert result["reportType"] == "lost"
    assert result["category"] == "electronics"
    assert result["color"].lower() == "black"
    assert "Library" in result["locationName"] or "library" in result["locationName"].lower()


def test_hindi_found_wallet():
    result = parse_report("मुझे एक काला बटुआ मिला लाइब्रेरी के पास")
    assert result["reportType"] == "found"
    assert result["category"] == "wallet"
    assert result["language"] == "hi"


def test_hindi_color_is_detected():
    # Regression: \b does not match around Devanagari vowel signs, so काला used
    # to be missed entirely and every Hindi report came back with no colour.
    result = parse_report("मुझे एक काला बटुआ मिला लाइब्रेरी के पास")
    assert result["color"] == "काला"


def test_latin_color_does_not_match_inside_a_word():
    # "brownish" contains "brown" but must not be reported as the colour brown.
    result = parse_report("I lost a brownish coloured diary")
    assert result["color"] != "brown"


def test_trailing_time_word_is_stripped_from_location():
    result = parse_report("I lost my keys at Central Library yesterday")
    assert result["locationName"].lower().endswith("library")
    assert "yesterday" not in result["locationName"].lower()


def test_falls_back_to_today_when_no_date_present():
    result = parse_report("left my umbrella somewhere on campus")
    assert result["incidentDate"]
    assert len(result["incidentDate"]) == 10


def test_needs_review_is_always_true():
    # The assistant only ever suggests fields; a human confirms them.
    assert parse_report("black wallet near the gate")["needsReview"] is True