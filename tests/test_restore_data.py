from __future__ import annotations

import csv
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

from restore_data import restore

STREET = {
    "name": "Orchard Road",
    "category": "Trade & Industry",
    "tags": ["market", "estate"],
    "aliases": ["乌节路"],
    "polyline": "abc;def",
}


class RestoreTests(unittest.TestCase):
    def test_keeps_geometry_aliases_and_model_category(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            restore([STREET], Path(tmp))
            with open(Path(tmp) / "osm-streets.csv", encoding="utf-8", newline="") as handle:
                osm = next(csv.DictReader(handle))
            with open(Path(tmp) / "street_categories.csv", encoding="utf-8", newline="") as handle:
                category = next(csv.DictReader(handle))
        self.assertEqual((osm["polyline"], osm["aliases"]), ("abc;def", "乌节路"))
        self.assertEqual(category["primary_category"], "trade_industry")
        self.assertEqual((category["tags"], category["source"]), ("market|estate", "llm"))

    def test_refuses_to_overwrite_existing_data(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            restore([STREET], Path(tmp))
            with self.assertRaises(FileExistsError):
                restore([STREET], Path(tmp))


if __name__ == "__main__":
    unittest.main()
