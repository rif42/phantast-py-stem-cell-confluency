"""
Tests for hardware fingerprint module - Task 2
"""

import pytest
from unittest.mock import patch, MagicMock
import os
import sys

# Ensure src is in path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))


class TestGetMachineId:
    """Test get_machine_id() function"""

    def test_returns_64_char_hex_string(self):
        """Machine ID should be a SHA-256 hex string (64 chars)"""
        from src.services.hw_fingerprint import get_machine_id

        result = get_machine_id()

        assert isinstance(result, str)
        assert len(result) == 64
        assert result.islower()  # SHA-256 hex is lowercase

    def test_is_deterministic(self):
        """Same inputs should produce same machine ID"""
        from src.services.hw_fingerprint import get_machine_id

        with patch(
            "src.services.hw_fingerprint.uuid.getnode", return_value=0xAABBCCDDEEFF
        ):
            with patch(
                "src.services.hw_fingerprint.platform.node", return_value="test-pc"
            ):
                with patch("src.services.hw_fingerprint.subprocess.run") as mock_run:
                    mock_run.return_value = MagicMock(stdout="WD-12345\n")

                    result1 = get_machine_id()
                    result2 = get_machine_id()

                    assert result1 == result2

    def test_fallback_when_mac_random(self):
        """Should use hostname when MAC is unreliable (multicast bit set)"""
        from src.services.hw_fingerprint import get_machine_id

        # Random MAC has multicast bit set (bit 0 of first octet)
        random_mac = 0x010000000000  # Multicast bit set

        with patch("src.services.hw_fingerprint.uuid.getnode", return_value=random_mac):
            with patch(
                "src.services.hw_fingerprint.platform.node", return_value="test-host"
            ):
                with patch("src.services.hw_fingerprint.subprocess.run") as mock_run:
                    mock_run.return_value = MagicMock(stdout="WD-12345\n")

                    result = get_machine_id()

                    assert len(result) == 64

    def test_wmic_subprocess_failure(self):
        """Should handle WMIC failure gracefully"""
        from src.services.hw_fingerprint import get_machine_id

        with patch(
            "src.services.hw_fingerprint.uuid.getnode", return_value=0xAABBCCDDEEFF
        ):
            with patch(
                "src.services.hw_fingerprint.platform.node", return_value="test-pc"
            ):
                with patch(
                    "src.services.hw_fingerprint.subprocess.run",
                    side_effect=FileNotFoundError(),
                ):
                    # Should not raise, should still return valid hash
                    result = get_machine_id()

                    assert len(result) == 64


class TestPersistMachineId:
    """Test machine ID persistence"""

    def test_get_persisted_returns_none_when_not_exists(self):
        """Should return None when no persisted ID exists"""
        from src.services.hw_fingerprint import get_persisted_machine_id

        # Use a unique temp directory to avoid conflicts
        temp_dir = "/nonexistent/path/that/does/not/exist"

        with patch(
            "src.services.hw_fingerprint.get_appdata_path", return_value=temp_dir
        ):
            result = get_persisted_machine_id()

            assert result is None

    def test_persist_and_retrieve(self):
        """Should be able to persist and retrieve machine ID"""
        from src.services.hw_fingerprint import (
            persist_machine_id,
            get_persisted_machine_id,
            get_machine_id,
        )

        test_id = "a" * 64  # Valid 64-char hex

        # Mock the AppData path to use temp directory
        temp_dir = os.environ.get("TEMP", os.path.expanduser("~"))

        with patch(
            "src.services.hw_fingerprint.get_appdata_path", return_value=temp_dir
        ):
            persist_machine_id(test_id)
            result = get_persisted_machine_id()

            assert result == test_id

    def test_get_or_create_returns_existing(self):
        """Should return persisted ID if it exists"""
        from src.services.hw_fingerprint import get_or_create_machine_id

        existing_id = "b" * 64
        temp_dir = os.environ.get("TEMP", os.path.expanduser("~"))

        with patch(
            "src.services.hw_fingerprint.get_persisted_machine_id",
            return_value=existing_id,
        ):
            result = get_or_create_machine_id()

            assert result == existing_id

    def test_get_or_create_creates_new(self):
        """Should create new ID if none persisted"""
        from src.services.hw_fingerprint import get_or_create_machine_id

        with patch(
            "src.services.hw_fingerprint.get_persisted_machine_id", return_value=None
        ):
            with patch(
                "src.services.hw_fingerprint.get_machine_id", return_value="c" * 64
            ):
                with patch(
                    "src.services.hw_fingerprint.persist_machine_id"
                ) as mock_persist:
                    result = get_or_create_machine_id()

                    assert len(result) == 64
                    mock_persist.assert_called_once()
