# API documentation

## AI service

Base URL (local): `http://localhost:8000`

### Authentication

All `/ai/*` endpoints require the `X-Internal-Key` header. Express sends it.
The value must match the `AI_INTERNAL_KEY` environment variable.

- Missing or wrong key: `401` with `{"code": "unauthorized", "detail": "..."}`
- `AI_INTERNAL_KEY` not set on the server: `503` with `{"code": "ai_not_configured", "detail": "..."}`
- `/health` is not protected.

### `GET /health`

Returns `{"status": "ok", "service": "researchconnect-ai-service"}`.

### `POST /ai/chat`

Research assistant chatbot. Body: `{"message": "..."}` and optional `history`.
Uses Gemini.

### `POST /ai/roadmap`

AI research roadmap. Body: the nine user profile fields at top level:
`academic_year`, `course_or_department`, `technical_skills`,
`previous_projects`, `research_interests`, `previous_research_experience`,
`target_goal`, `target_goal_details`, `available_time`.

Express checks for an incomplete profile and returns `400 profile_incomplete`
before calling this endpoint. The AI service returns `422` if all nine fields
are empty. Uses Gemini.

### `POST /ai/match`

Smart Matching and Recommendations. Deterministic and rule-based. Does not use
Gemini or embeddings.

Request:

```json
{
  "profile": {
    "academic_year": "2nd year",
    "course_or_department": "B.Tech CSE",
    "technical_skills": ["Python", "C++"],
    "previous_projects": ["Image classifier using CNNs"],
    "research_interests": ["Computer vision"],
    "previous_research_experience": null,
    "target_goal": "research_internship",
    "target_goal_details": null,
    "available_time": "8 hours a week"
  },
  "professors": [
    {
      "id": "sha256:ab12...",
      "full_name": "Dr. Example Name",
      "designation": "Associate Professor",
      "institution": "NIT Trichy",
      "institution_short": "NITT",
      "department_raw": "NITT CSE",
      "tracks": ["AI_ML", "CSE"],
      "research_areas": ["Computer vision"],
      "lab_name": null,
      "email": "example@example.edu",
      "profile_url": "https://example.edu/faculty/example",
      "scholar_or_dblp_url": null,
      "accepting_students": null
    }
  ]
}
```

Response (sorted by score, then professor id):

```json
[
  {
    "professor_id": "sha256:ab12...",
    "score": 87,
    "reason": "Matches your interest in Computer vision."
  }
]
```

- `score` is an integer from 0 to 100.
- Every professor sent gets one result.
- Empty `professors` returns `[]`.
- Up to 500 professors per request; more returns `422`.
- Duplicate professor ids return `422`.
- Extra professor fields are ignored.
- Null `tracks` or `research_areas` are treated as empty lists.
- `full_name` can be `null`.
- Research points use concept or synonym matches at full credit and
  single-word matches at 40% credit. Generic words do not count.
- Skill track hints give 25% credit; project track hints give 50% credit.
- Target goal points need professor research areas that overlap the student's
  interests, skills or projects. A lab name or any research area is not enough.
- URLs are removed from reasons.

Error format for AI service errors:

```json
{"code": "ai_upstream_error", "detail": "..."}
```

Validation errors (`422`) use the same shape, with a list in `detail`:

```json
{"code": "validation_error", "detail": [{"type": "missing", ...}]}
```

## Express backend

Express handles user authentication, fetches the logged-in user's profile, and
sends `X-Internal-Key` on every AI service call. Express handles incomplete
profile checks (`400 profile_incomplete`), basic filtering (track, institution,
search, pagination), and sorting/joining full professor objects for `/ai/match`.
