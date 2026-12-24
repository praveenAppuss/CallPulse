"""Phone number normalization supporting Indian +91 and international E.164 formats."""

import re

_NON_DIGIT_RE = re.compile(r"\D+")
_E164_MIN_DIGITS = 8
_E164_MAX_DIGITS = 15


def normalize_phone(raw_phone: str) -> str:
    """Normalize an Indian or international phone number to E.164 format.

    Rules:
    - Bare 10-digit Indian numbers (e.g. ``9847011201``) -> ``+919847011201``
    - Leading ``0`` + 10 digits (e.g. ``098470 11201``) -> ``+919847011201``
    - Leading ``91`` + 10 digits (e.g. ``91-98470-11201``) -> ``+919847011201``
    - Leading ``0091`` + 10 digits -> ``+919847011201``
    - Any international number with leading ``+`` (e.g. ``+41 98479 99881``,
      ``+971 50 123 4567``, ``+1 415 555 0199``, ``+44 7700 900077``):
      strips spaces/dashes/parentheses, keeps leading ``+``, and accepts 8-15 digits.
    - Leading ``00`` international prefix (e.g. ``0044 7700 900077``) -> ``+447700900077``.

    Raises:
        ValueError: If the phone number does not contain between 8 and 15 valid digits.
    """
    if raw_phone is None:
        raise ValueError("Phone number cannot be empty.")

    stripped = raw_phone.strip()
    if not stripped:
        raise ValueError("Phone number cannot be empty.")

    has_plus = stripped.startswith("+")
    digits = _NON_DIGIT_RE.sub("", stripped)

    if not digits:
        raise ValueError(f"Phone number must contain digits: {raw_phone!r}")

    # Explicit international format with leading '+'
    if has_plus:
        if len(digits) == 12 and digits.startswith("91"):
            return f"+{digits}"
        if _E164_MIN_DIGITS <= len(digits) <= _E164_MAX_DIGITS:
            return f"+{digits}"
        raise ValueError(
            f"Invalid phone number length: expected {_E164_MIN_DIGITS}-{_E164_MAX_DIGITS} digits."
        )

    # International dialing prefix '00'
    if digits.startswith("00"):
        intl = digits[2:]
        if _E164_MIN_DIGITS <= len(intl) <= _E164_MAX_DIGITS:
            return f"+{intl}"
        raise ValueError(
            f"Invalid phone number length: expected {_E164_MIN_DIGITS}-{_E164_MAX_DIGITS} digits."
        )

    # Common Indian formats without '+'
    if len(digits) == 12 and digits.startswith("91"):
        return f"+{digits}"
    if len(digits) == 11 and digits.startswith("0"):
        return f"+91{digits[1:]}"
    if len(digits) == 10:
        return f"+91{digits}"

    # Fallback: accept any 8-15 digit number as international E.164
    if _E164_MIN_DIGITS <= len(digits) <= _E164_MAX_DIGITS:
        return f"+{digits}"

    raise ValueError(
        f"Invalid phone number length: expected {_E164_MIN_DIGITS}-{_E164_MAX_DIGITS} digits."
    )


def normalize_indian_phone(raw_phone: str) -> str:
    """Backward-compatible alias for ``normalize_phone``."""
    return normalize_phone(raw_phone)
