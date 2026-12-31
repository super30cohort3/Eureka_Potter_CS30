from __future__ import annotations

import json
import sys
from collections import Counter
from pathlib import Path

DEFAULT_FIXTURE = Path(__file__).resolve().parent / "fixtures" / "professors_live_run.jsonl"

VALID_DOMAINS = {
    "AI_FOUNDATION_MODELS",
    "VISION_GRAPHICS_XR",
    "ROBOTICS_EMBODIED_AI",
    "SYSTEMS_CLOUD_COMPILERS",
    "SECURITY_PRIVACY",
    "DATA_DB_IR",
    "THEORY_QUANTUM",
    "HCI_COMPUTATIONAL_SOCIAL",
    "HARDWARE_CHIPS_PHOTONICS",
    "BIO_SCIENCE_AI",
}
VALID_TRACKS = {"AI_ML", "CSE", "ECE_EE"}
VALID_PROJECT_STATUSES = {"ongoing", "past", "unknown"}
VALID_SOURCE_TYPES = {"faculty_directory", "program_portal", "openings_board", "lab_page"}
VALID_PROGRAMS = {
    "SURGE",
    "SPARK",
    "SFP",
    "SURE",
    "SRFP",
    "SFRF",
    "SURP",
    "SPURS",
    "IRCC",
    "REU",
}


def validate_fixture(path: Path = DEFAULT_FIXTURE) -> int:
    if not path.exists():
        print(f"Fixture not found: {path}")
        return 1

    rows = [
        json.loads(line)
        for line in path.read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]
    counts: Counter[str] = Counter()
    errors: list[str] = []
    seen_keys: set[str] = set()

    for idx, row in enumerate(rows, start=1):
        key = row.get("source_key")
        if not key or key in seen_keys:
            errors.append(f"row {idx}: missing or duplicate source_key={key!r}")
        seen_keys.add(str(key))

        source_type = row.get("source_type")
        if source_type is not None:
            if source_type not in VALID_SOURCE_TYPES:
                errors.append(f"row {idx}: invalid source_type={source_type!r}")
            counts[f"source_type:{source_type}"] += 1

        tracks = row.get("tracks")
        if not isinstance(tracks, list) or any(t not in VALID_TRACKS for t in tracks):
            errors.append(f"row {idx}: invalid tracks={tracks!r}")

        domains = row.get("research_domains")
        if not isinstance(domains, list) or any(d not in VALID_DOMAINS for d in domains):
            errors.append(f"row {idx}: invalid research_domains={domains!r}")
        if domains:
            counts["with_domains"] += 1

        programs = row.get("programs", [])
        if programs is not None:
            if not isinstance(programs, list):
                errors.append(f"row {idx}: programs is not a list")
            else:
                if programs:
                    counts["with_programs"] += 1
                for p_idx, prog in enumerate(programs):
                    if not isinstance(prog, str) or not prog.strip():
                        errors.append(f"row {idx}.programs[{p_idx}]: invalid program={prog!r}")
                    else:
                        norm_prog = prog.strip().upper()
                        counts[f"program:{norm_prog}"] += 1
                        if norm_prog not in VALID_PROGRAMS:
                            counts["unknown_program_tags"] += 1

        if row.get("lab_name"):
            counts["with_lab_name"] += 1
        if row.get("opening_summary"):
            counts["with_opening_summary"] += 1

        projects = row.get("projects")
        if not isinstance(projects, list):
            errors.append(f"row {idx}: projects is not a list")
        else:
            if projects:
                counts["with_projects"] += 1
            for p_idx, proj in enumerate(projects):
                if not isinstance(proj, dict) or not proj.get("title"):
                    errors.append(f"row {idx}.projects[{p_idx}]: missing title")
                elif proj.get("status") not in VALID_PROJECT_STATUSES:
                    errors.append(f"row {idx}.projects[{p_idx}]: bad status={proj.get('status')!r}")

        accepting = row.get("accepting_students")
        if accepting is True:
            counts["accepting_true"] += 1
        elif accepting is False:
            counts["accepting_false"] += 1
        elif accepting is not None:
            errors.append(f"row {idx}: non-tristate accepting_students={accepting!r}")

        counts[f"country:{row.get('country') or 'MISSING'}"] += 1

    total = len(rows)
    print(f"Rows={total} | errors={len(errors)}")
    for k in (
        "with_domains",
        "with_programs",
        "with_lab_name",
        "with_projects",
        "with_opening_summary",
        "accepting_true",
        "accepting_false",
    ):
        print(f"  {k}: {counts[k]}/{total}")

    countries = {k.split(":", 1)[1]: v for k, v in counts.items() if k.startswith("country:")}
    source_types = {k.split(":", 1)[1]: v for k, v in counts.items() if k.startswith("source_type:")}
    programs_summary = {k.split(":", 1)[1]: v for k, v in counts.items() if k.startswith("program:")}
    print(f"  countries: {countries}")
    if source_types:
        print(f"  source_types: {source_types}")
    if programs_summary:
        print(f"  programs: {programs_summary}")
    if counts["unknown_program_tags"]:
        print(f"  note: {counts['unknown_program_tags']} non-standard program tag(s) detected")
    for err in errors[:20]:
        print("  ERR:", err)

    return 1 if errors else 0


if __name__ == "__main__":
    target = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_FIXTURE
    raise SystemExit(validate_fixture(target))