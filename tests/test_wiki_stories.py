from __future__ import annotations

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

from wiki_stories import load_collections, load_elements, parse_page, render

ROOT = Path(__file__).resolve().parents[1]

PAGE = """---
type: elements
---

# Lorong

Malay for "lane".[^2] See [[jalan|Jalan]] & others.

## History

Older.[^1]

## Streets

**A** · Lorong Ampas

[^1]: [First — NLB](https://example.org/1)
[^2]: [Second](https://example.org/2?a=1&b=2)
"""


class WikiStoriesTests(unittest.TestCase):
    def test_parses_sections_and_sources(self) -> None:
        title, sections, sources = parse_page(PAGE)
        self.assertEqual(title, "Lorong")
        self.assertEqual(sections["History"], "Older.[^1]")
        self.assertEqual(sources["1"], {"title": "First — NLB", "url": "https://example.org/1"})

    def test_numbers_footnotes_in_reading_order_and_escapes(self) -> None:
        _, sections, sources = parse_page(PAGE)
        story = render([sections[""], sections["History"]], sources)
        self.assertIn("See Jalan &amp; others.", story["paragraphs"][0])
        self.assertIn('href="https://example.org/2?a=1&amp;b=2"', story["paragraphs"][0])
        self.assertIn(">2</a>", story["paragraphs"][1])
        self.assertEqual([s["title"] for s in story["sources"]], ["Second", "First — NLB"])

    def test_missing_footnote_fails(self) -> None:
        with self.assertRaises(KeyError):
            render(["Unsourced.[^9]"], {})


class PublishedStoriesTests(unittest.TestCase):
    def test_every_wiki_element_has_a_sourced_story(self) -> None:
        elements = load_elements(ROOT / "wiki" / "elements")
        self.assertGreaterEqual(len(elements), 10)
        for element in elements:
            with self.subTest(element=element["name"]):
                self.assertTrue(element["paragraphs"])
                self.assertTrue(element["sources"])
                self.assertNotIn("[", "".join(element["paragraphs"]))

    def test_collections_match_streets(self) -> None:
        names = ["Lorong Pisang Emas", "Lorong 21A Geylang", "Lorong 1", "Jalan Besar"]
        collections = load_collections(
            ROOT / "data" / "collections.yaml", ROOT / "wiki" / "elements", names
        )
        streets = {c["id"]: c["streets"] for c in collections}
        self.assertEqual(streets["banana-lorongs"], ["Lorong Pisang Emas"])
        self.assertEqual(streets["geylang-lorongs"], ["Lorong 21A Geylang"])
        self.assertEqual(streets["jalans-1967"], ["Jalan Besar"])


if __name__ == "__main__":
    unittest.main()
