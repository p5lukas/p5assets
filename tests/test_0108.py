"""0.10.8: the builder's season text can be spelled out or written with digits."""
from app import styles


def test_season_spelling_is_kept_in_looks_and_presets():
    assert styles.sanitize({"seasonNum": "digits"}) == {"seasonNum": "digits"}
    assert styles.sanitize({"seasonNum": "words"}) == {"seasonNum": "words"}
    assert styles.sanitize({"seasonNum": "roman"}) == {}                    # unknown values are dropped
    assert styles.sanitize({"seasonNum": 3}) == {}
