"""
tests/test_alert_classification.py
===================================
Unit tests for :func:`services.alert_engine.classify_alert` and
:func:`services.alert_engine.get_alert_color`.

Boundary values under test
--------------------------
classify_alert
  29.9  -> NORMAL   (just below WATCH boundary)
  30.0  -> WATCH    (exact lower boundary)
  49.9  -> WATCH    (just below WARNING boundary)
  50.0  -> WARNING  (exact lower boundary)
  69.9  -> WARNING  (just below CRITICAL boundary)
  70.0  -> CRITICAL (exact lower boundary)

get_alert_color
  Each level maps to its specified hex code.
  An unknown level raises ValueError.
"""
import sys
import os

# Allow running from repo root or backend/ directory
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import pytest
from services.alert_engine import classify_alert, get_alert_color


# ---------------------------------------------------------------------------
# classify_alert -- boundary tests
# ---------------------------------------------------------------------------

class TestClassifyAlertBoundaries:
    """Verify exact threshold behaviour for classify_alert."""

    # NORMAL / WATCH boundary at 30

    def test_29_9_is_normal(self):
        """29.9 is strictly below 30 -> NORMAL."""
        assert classify_alert(29.9) == "NORMAL"

    def test_30_is_watch(self):
        """30.0 is the exact lower bound of WATCH."""
        assert classify_alert(30.0) == "WATCH"

    # WATCH / WARNING boundary at 50

    def test_49_9_is_watch(self):
        """49.9 is still inside the WATCH band."""
        assert classify_alert(49.9) == "WATCH"

    def test_50_is_warning(self):
        """50.0 is the exact lower bound of WARNING."""
        assert classify_alert(50.0) == "WARNING"

    # WARNING / CRITICAL boundary at 70

    def test_69_9_is_warning(self):
        """69.9 is still inside the WARNING band."""
        assert classify_alert(69.9) == "WARNING"

    def test_70_is_critical(self):
        """70.0 is the exact lower bound of CRITICAL."""
        assert classify_alert(70.0) == "CRITICAL"


# ---------------------------------------------------------------------------
# classify_alert -- interior / extremes (bonus coverage)
# ---------------------------------------------------------------------------

class TestClassifyAlertInterior:
    """Spot-checks well inside each band and at the absolute extremes."""

    @pytest.mark.parametrize("score,expected", [
        (0.0,   "NORMAL"),
        (15.0,  "NORMAL"),
        (35.0,  "WATCH"),
        (60.0,  "WARNING"),
        (85.0,  "CRITICAL"),
        (100.0, "CRITICAL"),
    ])
    def test_interior_values(self, score, expected):
        assert classify_alert(score) == expected


# ---------------------------------------------------------------------------
# get_alert_color -- mapping and error guard
# ---------------------------------------------------------------------------

class TestGetAlertColor:
    """Verify hex colour mapping and invalid-level error handling."""

    @pytest.mark.parametrize("level,expected_hex", [
        ("NORMAL",   "#2ECC71"),
        ("WATCH",    "#F39C12"),
        ("WARNING",  "#E67E22"),
        ("CRITICAL", "#E74C3C"),
    ])
    def test_valid_levels(self, level, expected_hex):
        assert get_alert_color(level) == expected_hex

    def test_invalid_level_raises_value_error(self):
        """A completely unknown level must raise ValueError, not KeyError."""
        with pytest.raises(ValueError, match="Unknown alert level"):
            get_alert_color("UNKNOWN")

    def test_lowercase_level_raises_value_error(self):
        """Level strings are case-sensitive; 'critical' is not 'CRITICAL'."""
        with pytest.raises(ValueError):
            get_alert_color("critical")
