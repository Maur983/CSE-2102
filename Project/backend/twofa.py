"""Helpers for two-factor authentication with an authenticator app (TT2-2)."""
import re

import pyotp

ISSUER = "Swap & Sell"


def is_valid_code_format(code):
    """Return True if code is a string of exactly 6 digits."""
    return isinstance(code, str) and re.fullmatch(r"[0-9]{6}", code) is not None


def verify_totp(secret, code):
    """Return True if code matches the secret (allows about 30 s of clock drift)."""
    if not secret or not is_valid_code_format(code):
        return False
    return pyotp.TOTP(secret).verify(code, valid_window=1)


def new_secret():
    """Generate a new random 2FA secret for a user."""
    return pyotp.random_base32()


def provisioning_uri(secret, username):
    """Return the otpauth:// link that authenticator apps read from a QR code."""
    return pyotp.TOTP(secret).provisioning_uri(name=username, issuer_name=ISSUER)
