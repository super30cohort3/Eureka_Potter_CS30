from __future__ import annotations

import re
from urllib.parse import unquote

from bs4 import BeautifulSoup

try:
    from .quality_guards import clean_text, sanitize_research_areas
except ImportError:
    from quality_guards import clean_text, sanitize_research_areas

EMAIL_RE = re.compile(r"[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}", re.I)
IGNORED_EMAIL_PREFIXES = ("noreply@", "no-reply@", "donotreply@", "webmaster@", "admin@")
IGNORED_EMAIL_DOMAINS = ("example.com", "domain.com", "sentry.io")

DESIGNATION_PATTERNS = (
    (r"\bChair Professor\b", "Chair Professor"),
    (r"\bInstitute Professor\b", "Institute Professor"),
    (r"\bAssociate Professor\b", "Associate Professor"),
    (r"\bAssistant Professor\b", "Assistant Professor"),
    (r"\bVisiting Professor\b", "Visiting Professor"),
    (r"\bProfessor of Practice\b", "Professor of Practice"),
    (r"\bEmeritus Professor\b", "Emeritus Professor"),
    (r"\bProfessor\b", "Professor"),
)

RESEARCH_HEADING_KEYS = (
    "research area",
    "research interest",
    "areas of interest",
    "area of specialization",
    "research focus",
    "specialization",
    "research topics",
)

_OBFUSCATED_AT_RE = re.compile(r"\s*(?:\[at\]|\(at\)|\{at\}|\s+at\s+)\s*", re.I)
_OBFUSCATED_DOT_RE = re.compile(r"\s*(?:\[dot\]|\(dot\)|\{dot\}|\s+dot\s+)\s*", re.I)


def _is_usable_email(candidate: str) -> bool:
    low = candidate.strip().lower()
    if not EMAIL_RE.fullmatch(low):
        return False
    if low.endswith((".png", ".jpg", ".jpeg", ".webp", ".svg", ".gif")):
        return False
    if low.startswith(IGNORED_EMAIL_PREFIXES):
        return False
    domain = low.split("@", 1)[1]
    return domain not in IGNORED_EMAIL_DOMAINS


def extract_email(soup: BeautifulSoup, text: str) -> str | None:
    for anchor in soup.select("a[href^='mailto:']"):
        href = str(anchor.get("href") or "").split("?", 1)[0]
        raw_addr = href.replace("mailto:", "", 1)
        candidate = unquote(raw_addr).strip().lower()
        if _is_usable_email(candidate):
            return candidate

    normalized = _OBFUSCATED_AT_RE.sub("@", text or "")
    normalized = _OBFUSCATED_DOT_RE.sub(".", normalized)
    for match in EMAIL_RE.finditer(normalized):
        candidate = match.group(0).lower()
        if _is_usable_email(candidate):
            return candidate
    return None


def extract_designation(text: str) -> str | None:
    compact = " ".join((text or "").split())
    for pattern, canonical in DESIGNATION_PATTERNS:
        if re.search(pattern, compact, flags=re.I):
            return canonical
    return None


def _collect_heading_candidates(heading: BeautifulSoup) -> list[str]:
    candidates: list[str] = []

    sibling = heading.find_next_sibling(["ul", "ol", "p", "div", "dd", "td"])
    if sibling is not None:
        li_items = [li.get_text(" ", strip=True) for li in sibling.find_all("li")]
        candidates.extend(li_items or re.split(r"[,;|•/\n]+", sibling.get_text(" ", strip=True)))

    parent = heading.parent
    if not candidates and parent is not None and parent.name in {"div", "section", "article", "li", "td", "th"}:
        parent_sibling = parent.find_next_sibling(["ul", "ol", "p", "div", "dd", "td"])
        if parent_sibling is not None:
            li_items = [li.get_text(" ", strip=True) for li in parent_sibling.find_all("li")]
            candidates.extend(li_items or re.split(r"[,;|•/\n]+", parent_sibling.get_text(" ", strip=True)))

    return candidates


def extract_research_areas(soup: BeautifulSoup, max_items: int = 12) -> list[str]:
    collected: list[str] = []

    for heading in soup.find_all(["h1", "h2", "h3", "h4", "strong", "dt", "label", "th"]):
        label = clean_text(heading.get_text(" ", strip=True)).lower()
        if not label or len(label) > 80:
            continue
        if not any(key in label for key in RESEARCH_HEADING_KEYS):
            continue

        collected.extend(_collect_heading_candidates(heading))
        if len(sanitize_research_areas(collected, max_items=max_items)) >= max_items:
            break

    return sanitize_research_areas(collected, max_items=max_items)


def enrich_profile_html(html: str) -> dict[str, object]:
    if not html or not html.strip():
        return {"email": None, "designation": None, "research_areas": []}

    soup = BeautifulSoup(html, "lxml")
    for tag in soup(["script", "style", "noscript", "nav", "footer"]):
        tag.decompose()

    text = clean_text(soup.get_text(" ", strip=True))
    return {
        "email": extract_email(soup, text),
        "designation": extract_designation(text),
        "research_areas": extract_research_areas(soup),
    }