"""Look up reviewed categories by the distinctive part of a street name."""

from __future__ import annotations

import csv
import re
from pathlib import Path

DEFAULT_NAMES_PATH = Path(__file__).resolve().parents[1] / "data" / "name-categories.csv"

GENERIC_WORDS = frozenset(
    [
        "alley",
        "avenue",
        "boulevard",
        "bow",
        "bridge",
        "business",
        "causeway",
        "central",
        "circle",
        "circus",
        "close",
        "concourse",
        "court",
        "crescent",
        "crossing",
        "drive",
        "estate",
        "expressway",
        "farmway",
        "field",
        "flyover",
        "garden",
        "gardens",
        "gate",
        "green",
        "grove",
        "height",
        "heights",
        "highway",
        "hill",
        "hills",
        "interchange",
        "island",
        "junction",
        "lane",
        "link",
        "loop",
        "mall",
        "park",
        "path",
        "place",
        "plain",
        "point",
        "promenade",
        "quay",
        "ridge",
        "ring",
        "rise",
        "road",
        "sector",
        "service",
        "square",
        "street",
        "terrace",
        "track",
        "tunnel",
        "turn",
        "vale",
        "viaduct",
        "view",
        "walk",
        "way",
        "east",
        "lower",
        "new",
        "north",
        "old",
        "south",
        "upper",
        "west",
    ]
)
LEADING_WORDS = frozenset({"east", "lower", "new", "north", "old", "south", "upper", "west"})
NUMBER_RE = re.compile(r"\d+[a-z]?|[a-z]")


def base_name(street_name: str) -> str:
    """Drop numbers, street types and directions: "Upper Boon Keng Road" -> "boon keng"."""
    words = [w for w in street_name.casefold().split() if not NUMBER_RE.fullmatch(w)]
    while len(words) > 1 and words[-1] in GENERIC_WORDS:
        words.pop()
    while len(words) > 1 and words[0] in LEADING_WORDS:
        words.pop(0)
    return " ".join(words)


def load_name_categories(path: Path = DEFAULT_NAMES_PATH) -> dict[str, str]:
    with open(path, encoding="utf-8", newline="") as handle:
        return {row["name"]: row["category"] for row in csv.DictReader(handle)}
