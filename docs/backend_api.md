# Backend API

The base URL is `http://localhost:5000`. Requests and responses are JSON.

## Conventions

- Success: `{ "data": ... }`. Error: `{ "code": "...", "detail": "..." }`.
- Every endpoint except `/health`, register and login needs `Authorization: Bearer <token>`.
- Tokens last 7 days by default.
- Limits per 15 minutes: 20 register and login requests per IP address, 20 AI requests per user,
  and 10 resume uploads per user.

| Status | Codes |
| - | - |
| 400 | `validation_error`, `invalid_json`, `bad_request`, `profile_incomplete`, `resume_missing` |
| 401 | `unauthorized`, `invalid_credentials` |
| 404 | `not_found`, `professor_not_found` |
| 409 | `email_taken` |
| 413 | `body_too_large` |
| 415 | `resume_unsupported_type` |
| 422 | `resume_unreadable`, `resume_no_text` |
| 429 | `rate_limited`, `ai_quota_exceeded` |
| 500 | `internal_error` |
| 501 | `ai_feature_unavailable` |
| 502 | `ai_bad_response`, `ai_key_rejected`, `ai_upstream_error` |
| 503 | `ai_unreachable`, `ai_not_configured`, `ai_temporarily_unavailable`, `resume_busy` |
| 504 | `ai_timeout` |

## Accounts

### `POST /api/auth/register`

```json
{ "name": "Asha Verma", "email": "asha@example.com", "password": "at least 8 characters", "role": "student" }
```

`role` is `student` (default), `researcher` or `professor`. It is chosen by the user and not verified.
Returns 201 with `{ "data": { "token": "...", "user": { ... } } }`.

### `POST /api/auth/login`

Takes `email` and `password`. Returns 200 with the same shape as register.

## Profile

### `GET /api/users/me`

```json
{
  "data": {
    "id": "7b1f6a52-3c1e-4c0e-9f0a-2d5b8e6c1a11",
    "name": "Asha Verma",
    "email": "asha@example.com",
    "role": "student",
    "academic_year": "2nd year",
    "course_or_department": "B.Tech CSE",
    "technical_skills": ["Python", "C++"],
    "previous_projects": ["Image classifier using CNNs"],
    "research_interests": ["Computer vision"],
    "previous_research_experience": null,
    "target_goal": "research_internship",
    "target_goal_details": null,
    "available_time": "8 hours a week",
    "created_at": "2026-12-27T10:00:00.000Z",
    "updated_at": "2026-12-27T10:00:00.000Z"
  }
}
```

### `PATCH /api/users/me`

Send only the fields to change. `null` clears an optional text field. Returns the full profile.
`email` and `role` cannot be changed.

| Field | Limit |
| - | - |
| `name` | 120 characters, required |
| `academic_year` | 100 characters |
| `course_or_department` | 200 characters |
| `technical_skills` | 50 items of 100 characters |
| `previous_projects` | 30 items of 1000 characters |
| `research_interests` | 30 items of 200 characters |
| `previous_research_experience` | 3000 characters |
| `target_goal` | `publish_paper`, `research_internship`, `professor_collaboration`, `graduate_study` or `other` |
| `target_goal_details` | 1000 characters |
| `available_time` | 300 characters |

### `POST /api/users/me/resume`

Fills in the profile form from a file. Send the file itself as the request body (not multipart form data), up to 5 MB:

- a resume as a PDF or Word `.docx`
- a LinkedIn profile saved from LinkedIn with **Resources > Save to PDF** (**More** in some versions)

```js
const response = await fetch(`${API_BASE_URL}/api/users/me/resume`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/octet-stream' },
  body: file, // the File from <input type="file" accept=".pdf,.docx">
});
```

```json
{
  "data": {
    "profile": {
      "academic_year": "2nd year",
      "course_or_department": "B.Tech Computer Science and Engineering",
      "technical_skills": ["Python", "PyTorch"],
      "previous_projects": ["Crop Disease Detector: Trained a CNN that classifies 14 leaf diseases"],
      "previous_research_experience": "Research Intern, May 2026 – Jul 2026"
    },
    "missing": ["research_interests", "target_goal", "target_goal_details", "available_time"]
  }
}
```

**Nothing is saved.** Put `profile` in the form, let the user check it, and save it with `PATCH /api/users/me`.
`profile` holds only what was found, in the format that `PATCH` accepts. `missing` lists the fields the user still has
to fill in. Goals and available time are never in a resume. The file is read in memory and not stored.

It uses headings and patterns, not the AI service, so it also works when the AI service is offline. Scanned
or photographed resumes return `resume_no_text`. The server cannot read a LinkedIn profile from its link: LinkedIn
blocks automated access, so the user has to export the PDF.

## Professors

### `GET /api/professors`

| Query | Meaning |
| - | - |
| `track` | `CSE`, `AI_ML` or `ECE_EE` |
| `institution` | Short name such as `NITT`, in any case |
| `q` | Searches names and research areas |
| `page` | Starts at 1 |
| `limit` | 1 to 100, default 20 |

```json
{
  "data": [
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
  ],
  "page": 1,
  "limit": 20,
  "total": 1
}
```

### `GET /api/professors/:id`

Returns one professor in `data`.

## Institutions

### `GET /api/institutions`

Every institution that has professors, the largest first. There are no query parameters or pages.

```json
{
  "data": [
    {
      "code": "NITT",
      "name": "NIT Tiruchirappalli",
      "country": "India",
      "professor_count": 22,
      "accepting_students_count": 0,
      "tracks": ["AI_ML", "CSE"],
      "research_areas": ["Computer vision"]
    }
  ],
  "total": 1
}
```

`research_areas` holds up to 8, the most common first. To list the professors of one institution, use
`GET /api/professors?institution=NITT` with its `code`.

## AI

The server adds what the AI service needs and sends `X-Internal-Key` using `AI_INTERNAL_KEY`, which must be the same
for both services. The frontend never calls the AI service directly. On startup, the server logs whether the AI service accepts the key.
If it doesn't, AI requests return 502 `ai_key_rejected`, not 401, because the user's own login is still valid.

### `POST /api/ai/chat`

```json
{ "message": "How do I pick a topic?", "history": [{ "role": "user", "text": "Hi" }] }
```

Express retrieves up to 5 relevant, non-stale professors from the database with keyword search
(using `PROFESSOR_RETRIEVAL_LIMIT`, 1 to 8) and sends them as bounded context to `POST /ai/chat`.
The context never includes email. If retrieval finds no records, chat still works and the model
is told that no matching professor records were found. Retrieval errors are logged and chat
continues without context.

Returns `{ "data": { "reply": "...", "model": "..." } }`.

### `POST /api/ai/match`

All fields are optional. `limit` is the number of matches to return, 1 to 50, default 30.

```json
{ "track": "AI_ML", "institution": "NITT", "q": "vision", "limit": 30 }
```

Returns the best match first:

```json
{ "data": [{ "professor_id": "sha256:ab12...", "score": 87, "match_strength": "high", "reason": "...", "professor": { "id": "sha256:ab12..." } }] }
```

`match_strength` is `high` (70+), `moderate` (40-69) or `low` (below 40).
`professor` is the full professor object. Every professor who passes the filters is ranked, up to 500.
The professors' projects and research domains count towards the score, but are not in the response.

The AI service scores the professors with fixed rules in `ai-service/matching/`, so matching works without an
AI model or API key. The server sends `POST /ai/match` the profile and professors, sorts the scores and applies `limit`.

### Database connection

`DATABASE_URL` is the application database for users and auth. Set `DATABASE_SSL=true` when that
database needs SSL.

`PROFESSOR_DATABASE_URL` is the read-only professor database (for example Supabase). Set
`PROFESSOR_DATABASE_SSL=true` when it needs SSL. When `PROFESSOR_DATABASE_URL` is empty, the
server uses `DATABASE_URL` for professors too. Do not give a read-only professor role access to
the `users` table.

Set `PROFESSOR_RETRIEVAL_SOURCE=mock` to use the fixture file instead of PostgreSQL for chatbot
retrieval.

Known limitations of chatbot retrieval: it is keyword-based and does not rank by topic strength
or country preference. A query about a topic in one country can return professors from another
country, and a country-only match can appear when no strong topic match exists. The prompt tells
the model to list a professor only when the record supports the topic.

See the [AI service API](api_documentation.md) for that request and response.
