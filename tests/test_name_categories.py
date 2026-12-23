from __future__ import annotations

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

from name_categories import base_name, load_name_categories
from taxonomy import get_taxonomy


class NameCategoryTests(unittest.TestCase):
    def test_base_name_drops_types_numbers_and_directions(self) -> None:
        for street, expected in (
            ("Upper Boon Keng Road", "boon keng"),
            ("Tuas South Avenue 5", "tuas"),
            ("Loyang Way", "loyang"),
            ("Service Road", "service"),
            ("Saint George's Lane", "saint george's"),
        ):
            with self.subTest(street=street):
                self.assertEqual(base_name(street), expected)

    def test_table_is_reachable_and_uses_known_categories(self) -> None:
        known = set(get_taxonomy().categories)
        for name, category in load_name_categories().items():
            with self.subTest(name=name):
                self.assertEqual(base_name(name), name)
                self.assertIn(category, known)

    def test_numbered_streets_are_numeric_except_jalans(self) -> None:
        for street, expected in (
            ("Eunos Avenue 5A", "numeric_functional"),
            ("Tampines Central 8", "numeric_functional"),
            ("Jalan Gemala 2", "malay_archipelago"),
        ):
            with self.subTest(street=street):
                match = get_taxonomy().classify_by_rules(street)
                assert match is not None
                self.assertEqual(match.category_id, expected)


if __name__ == "__main__":
    unittest.main()
