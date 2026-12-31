from __future__ import annotations

import os
from typing import Any

import psycopg
from psycopg.types.json import Jsonb


def upsert_professors_pg(
    records: list[dict[str, Any]],
    manifest: dict[str, Any] | None = None,
    database_url: str | None = None,
) -> dict[str, int]:
    if not records:
        return {"attempted": 0, "inserted": 0, "updated": 0, "unchanged": 0}

    conn_str = database_url or os.getenv("DATABASE_URL")
    if not conn_str:
        raise ValueError("DATABASE_URL is not set and database_url was not provided.")

    sql = """
    INSERT INTO professors (
        source_key, full_name, designation, institution,
        institution_short, institution_type, state_or_city, country,
        department_raw, tracks, research_areas, research_domains,
        programs, lab_name, projects, opening_summary, email,
        profile_url, scholar_or_dblp_url, accepting_students,
        embedding_text, source, source_type, source_url, scraped_at,
        raw_hash, status, payload
    )
    VALUES (
        %(source_key)s, %(full_name)s, %(designation)s, %(institution)s,
        %(institution_short)s, %(institution_type)s, %(state_or_city)s, %(country)s,
        %(department_raw)s, %(tracks)s, %(research_areas)s, %(research_domains)s,
        %(programs)s, %(lab_name)s, %(projects)s, %(opening_summary)s, %(email)s,
        %(profile_url)s, %(scholar_or_dblp_url)s, %(accepting_students)s,
        %(embedding_text)s, %(source)s, %(source_type)s, %(source_url)s, %(scraped_at)s,
        %(raw_hash)s, %(status)s, %(payload)s
    )
    ON CONFLICT (source_key) DO UPDATE SET
        full_name = EXCLUDED.full_name,
        designation = COALESCE(EXCLUDED.designation, professors.designation),
        institution = EXCLUDED.institution,
        institution_short = EXCLUDED.institution_short,
        institution_type = EXCLUDED.institution_type,
        state_or_city = EXCLUDED.state_or_city,
        country = EXCLUDED.country,
        department_raw = EXCLUDED.department_raw,
        tracks = CASE
            WHEN jsonb_typeof(EXCLUDED.tracks) = 'array'
                 AND jsonb_array_length(EXCLUDED.tracks) > 0
            THEN EXCLUDED.tracks
            ELSE professors.tracks
        END,
        research_areas = CASE
            WHEN jsonb_typeof(EXCLUDED.research_areas) = 'array'
                 AND jsonb_array_length(EXCLUDED.research_areas) > 0
            THEN (
                SELECT COALESCE(jsonb_agg(DISTINCT elem), '[]'::jsonb)
                FROM jsonb_array_elements(professors.research_areas || EXCLUDED.research_areas) AS elem
            )
            ELSE professors.research_areas
        END,
        research_domains = CASE
            WHEN jsonb_typeof(EXCLUDED.research_domains) = 'array'
                 AND jsonb_array_length(EXCLUDED.research_domains) > 0
            THEN (
                SELECT COALESCE(jsonb_agg(DISTINCT elem), '[]'::jsonb)
                FROM jsonb_array_elements(professors.research_domains || EXCLUDED.research_domains) AS elem
            )
            ELSE professors.research_domains
        END,
        programs = (
            SELECT COALESCE(jsonb_agg(DISTINCT elem), '[]'::jsonb)
            FROM jsonb_array_elements(
                COALESCE(professors.programs, '[]'::jsonb) || COALESCE(EXCLUDED.programs, '[]'::jsonb)
            ) AS elem
        ),
        lab_name = COALESCE(EXCLUDED.lab_name, professors.lab_name),
        projects = CASE
            WHEN jsonb_typeof(EXCLUDED.projects) = 'array'
                 AND jsonb_array_length(EXCLUDED.projects) > 0
            THEN (
                SELECT COALESCE(jsonb_agg(elem ORDER BY ord), '[]'::jsonb)
                FROM (
                    SELECT DISTINCT ON (lower(COALESCE(elem->>'title', ''))) elem, ord
                    FROM jsonb_array_elements(
                        COALESCE(professors.projects, '[]'::jsonb) || COALESCE(EXCLUDED.projects, '[]'::jsonb)
                    ) WITH ORDINALITY AS t(elem, ord)
                    WHERE COALESCE(elem->>'title', '') <> ''
                    ORDER BY lower(COALESCE(elem->>'title', '')), ord
                ) deduped
            )
            ELSE professors.projects
        END,
        opening_summary = CASE
            WHEN EXCLUDED.opening_summary IS NULL OR EXCLUDED.opening_summary = '' THEN professors.opening_summary
            WHEN professors.opening_summary IS NULL OR professors.opening_summary = '' THEN EXCLUDED.opening_summary
            WHEN position(lower(EXCLUDED.opening_summary) in lower(professors.opening_summary)) > 0 THEN professors.opening_summary
            ELSE left(professors.opening_summary || ' | ' || EXCLUDED.opening_summary, 320)
        END,
        email = COALESCE(EXCLUDED.email, professors.email),
        profile_url = COALESCE(EXCLUDED.profile_url, professors.profile_url),
        scholar_or_dblp_url = COALESCE(
            EXCLUDED.scholar_or_dblp_url, professors.scholar_or_dblp_url
        ),
        accepting_students = CASE
            WHEN professors.accepting_students IS TRUE OR EXCLUDED.accepting_students IS TRUE THEN TRUE
            ELSE COALESCE(EXCLUDED.accepting_students, professors.accepting_students)
        END,
        embedding_text = EXCLUDED.embedding_text,
        source = EXCLUDED.source,
        source_type = CASE
            WHEN professors.source_type = 'faculty_directory' THEN 'faculty_directory'
            ELSE COALESCE(EXCLUDED.source_type, professors.source_type)
        END,
        source_url = EXCLUDED.source_url,
        scraped_at = EXCLUDED.scraped_at,
        raw_hash = EXCLUDED.raw_hash,
        status = COALESCE(EXCLUDED.status, 'active'),
        payload = EXCLUDED.payload,
        updated_at = NOW()
    WHERE professors.raw_hash IS DISTINCT FROM EXCLUDED.raw_hash
    RETURNING (xmax = 0) AS inserted;
    """

    inserted = updated = unchanged = 0

    with psycopg.connect(conn_str) as conn:
        with conn.cursor() as cur:
            for rec in records:
                tracks = rec.get("tracks") or []
                areas = rec.get("research_areas") or []
                domains = rec.get("research_domains") or []
                programs = rec.get("programs") or []
                projects = rec.get("projects") or []
                country = rec.get("country") or "India"
                inst_type = rec.get("institution_type") or (
                    "global" if country != "India" else "public"
                )
                params = {
                    "source_key": rec["source_key"],
                    "full_name": rec.get("full_name"),
                    "designation": rec.get("designation"),
                    "institution": rec.get("institution"),
                    "institution_short": rec.get("institution_short"),
                    "institution_type": inst_type,
                    "state_or_city": rec.get("state_or_city"),
                    "country": country,
                    "department_raw": rec.get("department_raw"),
                    "tracks": Jsonb(tracks),
                    "research_areas": Jsonb(areas),
                    "research_domains": Jsonb(domains),
                    "programs": Jsonb(programs),
                    "lab_name": rec.get("lab_name"),
                    "projects": Jsonb(projects),
                    "opening_summary": rec.get("opening_summary"),
                    "email": rec.get("email"),
                    "profile_url": rec.get("profile_url"),
                    "scholar_or_dblp_url": rec.get("scholar_or_dblp_url"),
                    "accepting_students": rec.get("accepting_students"),
                    "embedding_text": rec.get("embedding_text"),
                    "source": rec.get("source") or "web_scrape",
                    "source_type": rec.get("source_type") or "faculty_directory",
                    "source_url": rec.get("source_url"),
                    "scraped_at": rec.get("scraped_at"),
                    "raw_hash": rec.get("raw_hash"),
                    "status": rec.get("status") or "active",
                    "payload": Jsonb(rec),
                }
                cur.execute(sql, params)
                result = cur.fetchone()
                if result is None:
                    unchanged += 1
                elif result[0]:
                    inserted += 1
                else:
                    updated += 1

            if manifest is not None and manifest.get("run_id"):
                manifest_data = dict(manifest)
                manifest_data.setdefault("fetched_count", len(records))
                manifest_data["valid_count"] = len(records)
                manifest_data["upserted_count"] = inserted + updated
                manifest_data["modified_count"] = updated
                manifest_data.setdefault("error_count", 0)

                cur.execute(
                    """
                    INSERT INTO scrape_runs (run_id, manifest)
                    VALUES (%s, %s)
                    ON CONFLICT (run_id) DO NOTHING
                    """,
                    (manifest_data["run_id"], Jsonb(manifest_data)),
                )
        conn.commit()

    return {
        "attempted": len(records),
        "inserted": inserted,
        "updated": updated,
        "unchanged": unchanged,
    }