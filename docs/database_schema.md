# Database schema

PostgreSQL. The migrations in `server/database/migrations/` are the source of truth.

| Table | Written by | Key | Purpose |
| - | - | - | - |
| `users` | Server | `id` (uuid) | Accounts and profiles. Email is unique, ignoring case. |
| `professors` | Scraper | `source_key` | Scraped professors. The server only reads it. |
| `scrape_runs` | Scraper | `run_id` | One manifest per scraper run |

- In `users`, the columns from `academic_year` to `available_time` mirror `MatchProfile` in the AI service. Change them together.
- In `professors`, `tracks` and `research_areas` are JSONB arrays. Tracks are `CSE`, `AI_ML` or `ECE_EE`.
- `research_domains`, `projects` and `programs` are JSONB arrays too. The chatbot reads the first two, and so does matching.
- A new column in the scraper's loader needs a new migration in `server/database/migrations/`. That is what the deployment runs.
- The API hides professors whose `status` is `stale`.
