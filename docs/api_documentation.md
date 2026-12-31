# API documentation

## AI service

Base URL (local): `http://localhost:8000`

The only AI provider is a local Ollama server (`llama3.1:8b`). Gemini is no longer used.

### Authentication

All `/ai/*` endpoints require the `X-Internal-Key` header. Express sends it.
The value must match the `AI_INTERNAL_KEY` environment variable.

- Missing or wrong key: `401` with `{"code": "unauthorized", "detail": "..."}`
- `AI_INTERNAL_KEY` not set on the server: `503` with `{"code": "ai_not_configured", "detail": "..."}`
- `/health` is not protected.

### `GET /health`

Returns `{"status": "ok", "service": "researchconnect-ai-service"}`.

### `POST /ai/chat`

Research assistant chatbot. Uses local Ollama (`llama3.1:8b`) and makes exactly one model call.

Body:

```json
{
  "message": "Find professors working in computer vision in India",
  "history": [{ "role": "user", "text": "Hi" }],
  "professors": [
    {
      "name": "Dr. Example Name",
      "institution": "IIT Delhi",
      "department": "CSE",
      "country": "India",
      "research_areas": ["Computer vision"],
      "research_domains": ["Artificial intelligence"],
      "tracks": ["AI_ML"],
      "lab_name": "Vision Lab",
      "projects": ["Retinal image analysis"],
      "opening_summary": "One PhD opening.",
      "profile_url": "https://example.edu/faculty/example",
      "accepting_students": true
    }
  ]
}
```

- `history` is optional (max 50 messages).
- `professors` is optional (max 8 items, list fields max 10 items each). Express retrieves up to 5
  professors from the database and sends bounded context without email.
- Professor records are treated as untrusted data in the prompt. The model must not invent
  professor details and must say when no matching records were found.

Response: `{"reply": "...", "model": "llama3.1:8b"}`.

### `POST /ai/match`

Smart Matching and Recommendations. Deterministic and rule-based. Does not use Ollama or embeddings.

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
      "research_domains": ["Artificial intelligence"],
      "projects": ["Image segmentation"],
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
    "match_strength": "high",
    "reason": "Matches your interest in Computer vision. Fits your CSE track."
  }
]
```

`match_strength` is `high` (score 70 or more), `moderate` (40 to 69) or `low` (below 40).
`research_domains` and `projects` are optional; they help match technical skills and projects.
`reason` is a short explanation built only from scoring evidence.
