from __future__ import annotations

import re
from urllib.parse import unquote

from bs4 import BeautifulSoup

EMAIL_RE = re.compile(r"[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}", re.I)
DESIGNATION_PATTERNS = (
    r"\bChair Professor\b",
    r"\bInstitute Professor\b",
    r"\bAssociate Professor\b",
    r"\bAssistant Professor\b",
    r"\bVisiting Professor\b",
    r"\bProfessor of Practice\b",
    r"\bEmeritus Professor\b",
    r"\bProfessor\b",
)

RESEARCH_HEADING_KEYS = (
    "research area",
    "research interest",
    "areas of interest",
    "research focus",
    "specialization",
    "research topics",
)


def extract_email(soup: BeautifulSoup, text: str) -> str | None:
    for anchor in soup.select("a[href^='mailto:']"):
        href = anchor.get("href", "").split("?", 1)[0].replace("mailto:", "", 1)
        candidate = unquote(href).strip().lower()
        if EMAIL_RE.fullmatch(candidate):
            return candidate

    normalized = re.sub(r"\s*\[at\]\s*|\s*\(at\)\s*|\s+at\s+", "@", text, flags=re.I)
    normalized = re.sub(r"\s*\[dot\]\s*|\s*\(dot\)\s*|\s+dot\s+", ".", normalized, flags=re.I)
    match = EMAIL_RE.search(normalized)
    return match.group(0).lower() if match else None


def extract_designation(text: str) -> str | None:
    compact = " ".join(text.split())
    for pattern in DESIGNATION_PATTERNS:
        match = re.search(pattern, compact, flags=re.I)
        if match:
            return match.group(0).title()
    return None


def extract_research_areas(soup: BeautifulSoup, max_items: int = 12) -> list[str]:
    areas: list[str] = []
    seen: set[str] = set()

    for heading in soup.find_all(["h1", "h2", "h3", "h4", "strong", "dt", "label"]):
        label = " ".join(heading.get_text(" ", strip=True).split()).lower()
        if not any(key in label for key in RESEARCH_HEADING_KEYS):
            continue

        container = heading.find_next_sibling(["ul", "ol", "p", "div", "dd"])
        if container is None:
            continue

        li_items = [li.get_text(" ", strip=True) for li in container.find_all("li")]
        raw_items = li_items or re.split(r"[,;|•/]+", container.get_text(" ", strip=True))

        for item in raw_items:
            cleaned = " ".join(item.split()).strip(" .:-")
            key = cleaned.lower()
            if 2 <= len(cleaned) <= 90 and key not in seen:
                seen.add(key)
                areas.append(cleaned)
                if len(areas) >= max_items:
                    return areas

        if areas:
            break

    return areas


def enrich_profile_html(html: str) -> dict[str, object]:
    soup = BeautifulSoup(html, "lxml")
    for tag in soup(["script", "style", "noscript"]):
        tag.decompose()

    text = soup.get_text(" ", strip=True)
    return {
        "email": extract_email(soup, text),
        "designation": extract_designation(text),
        "research_areas": extract_research_areas(soup),
    }