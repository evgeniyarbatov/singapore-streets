"""Turn wiki element pages and street collections into data for the site."""

from __future__ import annotations

import html
import re
from pathlib import Path
from typing import Any

import yaml

STORY_SECTIONS = ("History", "How it is used")

FOOTNOTE_RE = re.compile(r"^\[\^(\w+)\]: \[(.+)\]\((\S+)\)$", re.MULTILINE)
REFERENCE_RE = re.compile(r"\[\^(\w+)\]")
WIKILINK_RE = re.compile(r"\[\[(?:[^\]|]+\|)?([^\]]+)\]\]")

Sources = dict[str, dict[str, str]]


def parse_page(text: str) -> tuple[str, dict[str, str], Sources]:
    """Return the title, the sections by heading ("" is the opening) and the footnotes."""
    body = re.sub(r"\A---\n.*?\n---\n", "", text, flags=re.DOTALL)
    sources = {key: {"title": title, "url": url} for key, title, url in FOOTNOTE_RE.findall(body)}
    body = FOOTNOTE_RE.sub("", body)
    title, _, rest = body.strip().removeprefix("# ").partition("\n")
    opening, *others = re.split(r"^## ", rest, flags=re.MULTILINE)
    sections = {"": opening.strip()}
    for section in others:
        heading, _, content = section.partition("\n")
        sections[heading.strip()] = content.strip()
    return title.strip(), sections, sources


def render(paragraphs: list[str], sources: Sources) -> dict[str, Any]:
    """Escape paragraphs to HTML and number the footnotes in reading order."""
    order: list[str] = []

    def cite(match: re.Match[str]) -> str:
        key = match.group(1)
        if key not in order:
            order.append(key)
        url = html.escape(sources[key]["url"])
        number = order.index(key) + 1
        return f'<sup><a href="{url}" target="_blank" rel="noopener">{number}</a></sup>'

    rendered = [
        REFERENCE_RE.sub(cite, html.escape(WIKILINK_RE.sub(r"\1", paragraph), quote=False))
        for paragraph in paragraphs
    ]
    return {"paragraphs": rendered, "sources": [sources[key] for key in order]}


def load_elements(elements_dir: Path) -> list[dict[str, Any]]:
    elements = []
    for path in sorted(elements_dir.glob("*.md")):
        title, sections, sources = parse_page(path.read_text(encoding="utf-8"))
        story = next((sections[name] for name in STORY_SECTIONS if name in sections), "")
        paragraphs = [p for p in f"{sections['']}\n\n{story}".split("\n\n") if p.strip()]
        elements.append({"id": path.stem, "name": title, **render(paragraphs, sources)})
    return elements


def load_collections(path: Path, elements_dir: Path, names: list[str]) -> list[dict[str, Any]]:
    raw = yaml.safe_load(path.read_text(encoding="utf-8"))["collections"]
    collections = []
    for entry in raw:
        streets = [name for name in names if re.search(entry["pattern"], name)]
        page = (elements_dir / f"{entry['element']}.md").read_text(encoding="utf-8")
        _, _, sources = parse_page(page)
        text = entry["text"].replace("{count}", str(len(streets)))
        collections.append(
            {
                "id": entry["id"],
                "title": entry["title"],
                "streets": streets,
                **render([text], sources),
            }
        )
    return collections
