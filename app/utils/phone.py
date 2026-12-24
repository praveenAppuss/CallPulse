"""Indian phone number normalization utility."""

import re

_NON_DIGIT_RE = re.compile(r"\D+")
_INDIAN_MOBILE_RE = re.compile(r"^[6-9]\d{9}$")


def normalize_indian_phone(raw_phone: str) -> str:
    """Normalize an Indian phone number to E.164 format (``+91XXXXXXXXXX``).

    Handles common input formats including:
    - ``+91 98470 12345``
    - ``91-98470-12345``
    - ``0091 9847012345``
    - ``098470 12345``
    - ``9847012345``
    - Numbers with spaces, dashes, dots, or parentheses.

    Raises:
        ValueError: If the input cannot be normalized to a valid 10-digit Indian mobile number.
    """
    if raw_phone is None:
        raise ValueError("Phone number cannot be None")

    digits = _NON_DIGIT_RE.sub("", raw_phone.strip())

    if len(digits) == 14 and digits.startswith("0091"):
        national = digits[4:]
    elif len(digits) == 12 and digits.startswith("91"):
        national = digits[2:]
    elif len(digits) == 11 and digits.startswith("0"):
        national = digits[1:]
    elif len(digits) == 10:
        national = digits
    else:
        raise ValueError(f"Invalid Indian phone number length: {raw_phone!r}")

    if not _INDIAN_MOBILE_RE.match(national):
        raise ValueError(f"Invalid Indian mobile number: {raw_phone!r}")

    return f"+91{national}"
