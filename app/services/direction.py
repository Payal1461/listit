"""Spot "I have to pay someone", which must not be saved as money to receive."""
import re

_OWE = re.compile(
    r"(mujhe|मुझे).*(\d{2,}|paise|paisa|rupaye|rupay|rupees|पैसे|रुपये|रुपए)\s*(rupaye|rupay|rupees|rs|रुपये|रुपए)?\s*(dene|dena|lautane|देने|देना|लौटाने)"
    r"|\bi (owe|have to pay|need to pay)\b",
    re.IGNORECASE,
)
_THEY_OWE = re.compile(r"(\bne\b|ने )\s*(mujhe|मुझे)", re.IGNORECASE)


def i_owe(text: str) -> bool:
    return bool(_OWE.search(text)) and not _THEY_OWE.search(text)
