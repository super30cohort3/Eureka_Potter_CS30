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
    """Idempotently upsert professor records into PostgreSQL using source_key."""
    conn_str = database_url or os.environ["DATABASE_URL"]
    if not records:
        return {"attempted": 0, "upserted": 0}

    sql = """
    INSERT INTO professors (
        source_key,
        full_name,
        designation,
        institution,
        institution_short,
        institution_type,
        state_or_city,
        country,
        department_raw,
        tracks,
        research_areas,
        lab_name,
        email,
        profile_url,
        scholar_or_dblp_url,
        accepting_students,
        embedding_text,
        source,
        source_url,
        raw_hash,
        status,
        payload
    )
    VALUES (
        %(source_key)s, %(full_name)s, %(designation)s, %(institution)s,
        %(institution_short)s, %(institution_type)s, %(state_or_city)s, %(country)s,
        %(department_raw)s, %(tracks)s, %(research_areas)s, %(lab_name)s,
        %(email)s, %(profile_url)s, %(scholar_or_dblp_url)s, %(accepting_students)s,
        %(embedding_text)s, %(source)s, %(source_url)s, %(raw_hash)s,
        %(status)s, %(payload)s
    )
    ON CONFLICT (source_key) DO UPDATE SET
        full_name = EXCLUDED.full_name,
        designation = EXCLUDED.designation,
        institution = EXCLUDED.institution,
        institution_short = EXCLUDED.institution_short,
        institution_type = EXCLUDED.institution_type,
        state_or_city = EXCLUDED.state_or_city,
        country = EXCLUDED.country,
        department_raw = EXCLUDED.department_raw,
        tracks = EXCLUDED.tracks,
        research_areas = EXCLUDED.research_areas,
        lab_name = EXCLUDED.lab_name,
        email = EXCLUDED.email,
        profile_url = EXCLUDED.profile_url,
        scholar_or_dblp_url = EXCLUDED.scholar_or_dblp_url,
        accepting_students = EXCLUDED.accepting_students,
        embedding_text = EXCLUDED.embedding_text,
        source = EXCLUDED.source,
        source_url = EXCLUDED.source_url,
        raw_hash = EXCLUDED.raw_hash,
        status = EXCLUDED.status,
        payload = EXCLUDED.payload,
        updated_at = NOW()
    WHERE professors.raw_hash IS DISTINCT FROM EXCLUDED.raw_hash;
    """

    params = [
        {
            **rec,
            "tracks": Jsonb(rec.get("tracks", [])),
            "research_areas": Jsonb(rec.get("research_areas", [])),
            "payload": Jsonb(rec),
        }
        for rec in records
    ]

    with psycopg.connect(conn_str) as conn:
        with conn.cursor() as cur:
            cur.executemany(sql, params)
            if manifest is not None:
                cur.execute(
                    """
                    INSERT INTO scrape_runs (run_id, manifest)
                    VALUES (%s, %s)
                    ON CONFLICT (run_id) DO NOTHING
                    """,
                    (manifest.get("run_id"), Jsonb(manifest)),
                )
        conn.commit()

    return {"attempted": len(records)}