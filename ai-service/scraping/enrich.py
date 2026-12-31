from __future__ import annotations

import re
from typing import Any
from urllib.parse import unquote, urljoin

from bs4 import BeautifulSoup

try:
    from .quality_guards import clean_text, sanitize_projects, sanitize_research_areas
except ImportError:
    from quality_guards import clean_text, sanitize_projects, sanitize_research_areas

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
    "mentor areas",
)

PROJECT_HEADING_KEYS = (
    "research project",
    "sponsored project",
    "funded project",
    "current project",
    "ongoing project",
    "completed project",
    "past project",
    "selected project",
    "projects",
    "fellowship projects",
)

PROGRAM_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("SURGE", re.compile(r"\bSURGE\b", re.I)),
    ("SPARK", re.compile(r"\bSPARK\b(?=\s+(?:fellow|intern|iit|roorkee|program))", re.I)),
    ("SFP", re.compile(r"\bSFP\b|\bSummer\s+Fellowship\s+Programme\b", re.I)),
    ("SURE", re.compile(r"\bSURE\b(?=\s+(?:fellow|intern|iit|hyderabad|program|src))", re.I)),
    ("SRFP", re.compile(r"\bSRFP\b|\bSummer\s+Research\s+Fellowship\s+Programme\b", re.I)),
    ("SFRF", re.compile(r"\bSFRF\b|\bSummer\s+Faculty\s+Research\s+Fellow\b", re.I)),
    ("SURP", re.compile(r"\bSURP\b|\bSummer\s+Undergraduate\s+Research\s+Programme\b", re.I)),
    ("SPURS", re.compile(r"\bSPURS\b", re.I)),
    ("IRCC", re.compile(r"\bIRCC\b", re.I)),
    ("REU", re.compile(r"\bNSF\s+REU\b|\bREU\b", re.I)),
)

LAB_CUE_RE = re.compile(
    r"\b(?:lab|laboratory|research\s+group|center|centre|institute\s+group|working\s+group)\b",
    re.I,
)
LAB_REJECT_RE = re.compile(
    r"\b(?:department\s+of|faculty\s+directory|home|login|contact|privacy|cookie|nirf|rti|sitemap)\b",
    re.I,
)
PROJECT_STOP_RE = re.compile(
    r"\b(?:publications?|courses?|teaching|awards?|patents?|students?|contact|biography|bio)\b\s*[:\-]?",
    re.I,
)
OPENING_POSITIVE_RE = re.compile(
    r"[^.!?\n]*(?:\b(?:accepting|recruiting|hiring|looking\s+for|seeking|open\s+positions?|vacancies|openings?|applications?\s+open)\b"
    r"[^.!?\n]*\b(?:intern|internship|phd|ms|m\.?tech|ra|jrf|srf|postdoc|student|fellow|visiting)\b"
    r"|\b(?:summer\s+internship|research\s+intern(?:ship)?|phd\s+openings?|summer\s+fellowship|mentor\s+list)\b)[^.!?\n]*",
    re.I,
)
OPENING_NEGATIVE_RE = re.compile(
    r"\b(?:not\s+(?:currently\s+)?accepting|no\s+(?:current\s+)?openings?|positions?\s+filled|closed|applications?\s+closed)\b",
    re.I,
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


def extract_program_tags(text: str) -> list[str]:
    haystack = text or ""
    tags: list[str] = []
    for tag, pattern in PROGRAM_PATTERNS:
        if pattern.search(haystack) and tag not in tags:
            tags.append(tag)
    return tags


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


def _content_root(soup: BeautifulSoup) -> BeautifulSoup:
    for selector in ("main", "article", "#content", ".content", ".profile-content"):
        node = soup.select_one(selector)
        if node is not None and len(clean_text(node.get_text(" ", strip=True))) > 80:
            return node
    return soup


def extract_lab_name(soup: BeautifulSoup, base_url: str | None = None) -> str | None:
    root = _content_root(soup)

    for heading in root.find_all(["h2", "h3", "h4", "strong", "dt"]):
        label = clean_text(heading.get_text(" ", strip=True))
        if 4 <= len(label) <= 90 and LAB_CUE_RE.search(label) and not LAB_REJECT_RE.search(label):
            return label

    for anchor in root.select("a[href]"):
        href = str(anchor.get("href") or "").strip()
        if not href or href.startswith(("#", "mailto:", "javascript:")):
            continue
        label = clean_text(anchor.get_text(" ", strip=True))
        if not label or len(label) < 4 or len(label) > 90:
            continue
        if LAB_REJECT_RE.search(label):
            continue
        if LAB_CUE_RE.search(label):
            if base_url:
                _ = urljoin(base_url, href)
            return label

    return None


def _infer_project_status(heading_label: str, item_text: str) -> str:
    combined = f"{heading_label} {item_text}".lower()
    if any(tok in combined for tok in ("completed", "past", "former", "concluded", "archive")):
        return "past"
    if any(tok in combined for tok in ("ongoing", "current", "active", "present", "sponsored")):
        return "ongoing"
    return "unknown"


def extract_projects(
    soup: BeautifulSoup,
    base_url: str | None = None,
    max_items: int = 10,
) -> list[dict[str, str | None]]:
    root = _content_root(soup)
    projects: list[dict[str, str | None]] = []
    seen_titles: set[str] = set()

    for heading in root.find_all(["h1", "h2", "h3", "h4", "strong", "dt", "th"]):
        heading_label = clean_text(heading.get_text(" ", strip=True)).lower()
        if not heading_label or len(heading_label) > 80:
            continue
        if not any(key in heading_label for key in PROJECT_HEADING_KEYS):
            continue

        container = heading.find_next_sibling(["ul", "ol", "table", "div", "dd", "td"])
        if container is None and heading.parent is not None:
            container = heading.parent.find_next_sibling(["ul", "ol", "table", "div", "dd", "td"])
        if container is None:
            continue

        nodes = container.find_all(["li", "tr"]) or [container]
        for node in nodes:
            raw_text = clean_text(node.get_text(" ", strip=True))
            if not raw_text:
                continue
            title = PROJECT_STOP_RE.split(raw_text, maxsplit=1)[0].strip(" -–—:;,")
            if len(title) < 8 or len(title) > 220:
                continue
            low = title.lower()
            if low in seen_titles or LAB_REJECT_RE.search(low):
                continue

            link = node.find("a", href=True)
            href = str(link["href"]).strip() if link else ""
            source_url = (
                urljoin(base_url, href)
                if base_url and href and not href.startswith(("#", "mailto:", "javascript:"))
                else None
            )

            seen_titles.add(low)
            projects.append({
                "title": title,
                "status": _infer_project_status(heading_label, raw_text),
                "source_url": source_url,
            })
            if len(projects) >= max_items:
                return sanitize_projects(projects, max_items=max_items)

    return sanitize_projects(projects, max_items=max_items)


def extract_opening_summary(text: str, max_chars: int = 240) -> str | None:
    compact = " ".join((text or "").split())
    if not compact:
        return None
    match = OPENING_POSITIVE_RE.search(compact)
    if not match:
        return None
    snippet = clean_text(match.group(0))
    if not snippet:
        return None
    return snippet[:max_chars].rstrip(" ,;")


def infer_accepting_students(text: str, opening_summary: str | None = None) -> bool | None:
    haystack = " ".join(part for part in (opening_summary or "", text or "") if part)
    if not haystack.strip():
        return None
    if OPENING_NEGATIVE_RE.search(haystack):
        return False
    if opening_summary or OPENING_POSITIVE_RE.search(haystack):
        return True
    return None


def enrich_profile_html(html: str, base_url: str | None = None) -> dict[str, Any]:
    if not html or not html.strip():
        return {
            "email": None,
            "designation": None,
            "research_areas": [],
            "lab_name": None,
            "projects": [],
            "opening_summary": None,
            "accepting_students": None,
            "program_tags": [],
        }

    soup = BeautifulSoup(html, "lxml")
    for tag in soup(["script", "style", "noscript", "nav", "footer"]):
        tag.decompose()

    text = clean_text(soup.get_text(" ", strip=True))
    opening_summary = extract_opening_summary(text)
    program_tags = extract_program_tags(f"{base_url or ''} {text}")

    if not opening_summary and program_tags:
        opening_summary = f"Associated with {', '.join(program_tags)} research/fellowship listings."

    return {
        "email": extract_email(soup, text),
        "designation": extract_designation(text),
        "research_areas": extract_research_areas(soup),
        "lab_name": extract_lab_name(soup, base_url=base_url),
        "projects": extract_projects(soup, base_url=base_url),
        "opening_summary": opening_summary,
        "accepting_students": infer_accepting_students(text, opening_summary),
        "program_tags": program_tags,
    }