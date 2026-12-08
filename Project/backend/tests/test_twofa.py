"""Unit tests for 2FA helpers (TT2-2), including input validation."""
import pyotp
import pytest

from twofa import is_valid_code_format, verify_totp


def test_valid_code_format():
    assert is_valid_code_format("123456")


@pytest.mark.parametrize(
    "bad_code",
    ["", "12345", "1234567", "abcdef", "12 456", "123456\n", None, 123456],
)
def test_invalid_code_format(bad_code):
    assert not is_valid_code_format(bad_code)


def test_verify_totp_accepts_current_code():
    secret = pyotp.random_base32()
    assert verify_totp(secret, pyotp.TOTP(secret).now())


def test_verify_totp_rejects_wrong_code():
    secret = pyotp.random_base32()
    wrong = "000000" if pyotp.TOTP(secret).now() != "000000" else "111111"
    assert not verify_totp(secret, wrong)


def test_verify_totp_rejects_missing_secret():
    assert not verify_totp(None, "123456")