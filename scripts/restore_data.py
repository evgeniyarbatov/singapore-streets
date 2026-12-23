#!/usr/bin/env python3
"""Rebuild the pipeline's working data from the published site.

Lets a machine without the OSM extract or the categorization results change rules,
overrides or the site while keeping the published geometry and model categories.
"""

from __future__ import annotations

import argparse
import csv
import gzip
import json
from pathlib import Path
from typing import Any

from categorize_streets import OUTPUT_FIELDS
from taxonomy import format_tags, get_taxonomy

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_PUBLISHED = ROOT / "site" / "dist" / "data" / "streets.json.gz"


def write_csv(path: Path, fields: list[str], rows: list[dict[str, str]]) -> None:
    with open(path, "x", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=fields, restval="")
        writer.writeheader()
        writer.writerows(rows)


def restore(streets: list[dict[str, Any]], data_dir: Path) -> None:
    taxonomy = get_taxonomy()
    ids = {category.name: category_id for category_id, category in taxonomy.categories.items()}
    data_dir.mkdir(parents=True, exist_ok=True)

    with open(data_dir / "street-names.txt", "x", encoding="utf-8") as handle:
        handle.writelines(f"{street['name']}\n" for street in streets)

    write_csv(
        data_dir / "osm-streets.csv",
        ["name", "polyline", "osm_source", "aliases"],
        [
            {
                "name": street["name"],
                "polyline": street["polyline"],
                "aliases": "|".join(street["aliases"]),
            }
            for street in streets
        ],
    )
    write_csv(
        data_dir / "street_categories.csv",
        OUTPUT_FIELDS,
        [
            {
                "street_name": street["name"],
                "primary_category": ids[street["category"]],
                "category": street["category"],
                "tags": format_tags(street["tags"]),
                "source": "rule" if taxonomy.classify_by_rules(street["name"]) else "llm",
            }
            for street in streets
        ],
    )


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("data_dir", type=Path)
    parser.add_argument("--published", type=Path, default=DEFAULT_PUBLISHED)
    args = parser.parse_args()

    with gzip.open(args.published, "rt", encoding="utf-8") as handle:
        streets = json.load(handle)
    restore(streets, args.data_dir)
    print(f"Restored {len(streets)} streets → {args.data_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
