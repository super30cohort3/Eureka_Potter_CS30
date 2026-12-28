# Matching

Smart Matching and Recommendations for the AI service.

`POST /ai/match` takes a student profile and a list of professors from Express.
It returns one result for every professor, sorted by descending score (0–100),
with a short reason.

Matching is deterministic and rule-based. It does not use Gemini or
embeddings. It works without any Gemini API key.

## Modules

- `schemas.py`: request and response models, input limits, duplicate id check.
- `normalize.py`: text normalization, abbreviations, track hints.
- `scoring.py`: central weights and scoring rules.
- `explanations.py`: short reasons built only from found evidence.
- `service.py`: scores, explains and sorts every professor.
- `router.py`: `POST /ai/match` route.

## Scoring (initial weights)

Weights live at the top of `scoring.py`.

| Category | Points |
| --- | --- |
| Research interest similarity | 55 |
| Technical skill relevance | 15 |
| Course/track compatibility | 15 |
| Target goal compatibility | 10 |
| Previous project relevance | 5 |

Rules:

- Empty `research_areas` gives no research points and no invented match.
- Concept or synonym match gives full credit; a single shared word gives
  `WORD_MATCH_FACTOR` (0.4) credit. Generic words are stopwords.
- A skill track hint gives `TRACK_HINT_FACTOR` (0.25) credit. A project track
  hint gives `PROJECT_TRACK_HINT_FACTOR` (0.5) credit.
- Target goal points need professor research areas that overlap the student's
  interests, skills or projects. A lab name or any research area is not enough.
- Abbreviations such as `CV`, `IR`, `ML` and `DL` expand only in context.
- Text is accent-folded, so `Café` equals `cafe`. Non-Latin text is kept.
- `series` and other words that already end in `s` are not singularized.
- Generic `communication skills` is not an ECE hint.
- Profile completeness (email, designation, URL) gives no points.
- URLs are removed from reasons. Missing professor data is stated honestly.
- `full_name` can be `null`.
- `accepting_students` counts only when it is explicitly `true`.
- Validation errors return `422` with `{"code": "validation_error", "detail": [...]}`.
- Results return all professors, sorted by score, then by professor id.
- Up to 500 professors per request.

All `/ai/*` routes require the `X-Internal-Key` header. Its value must match
`AI_INTERNAL_KEY` in the environment.
