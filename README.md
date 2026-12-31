# ResearchConnect (EUREKA)

ResearchConnect is a research-focused platform designed to connect students, researchers, mentors, and academic professionals.

## Repository structure

- `client/` — React + Vite frontend
- `server/` — Node.js + Express backend
- `ai-service/` — Python services for academic data collection, matching, and paper analysis
- `docs/` — Architecture and technical documentation
- `scripts/` — Project scripts
- `tests/` — Test planning and test assets

## Getting started

You need Node 22+, Python 3.10+ and PostgreSQL. Run these from the repository root.

1. Create the database: `createdb researchconnect`
2. Copy `.env.example` to `.env`. Set `DATABASE_URL`, `JWT_SECRET` and `AI_INTERNAL_KEY`. Start Ollama
   with the `llama3.1:8b` model for the chatbot. Set `DATABASE_SSL=true` when your database needs SSL.
3. Install everything:

   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   pip install -r ai-service/requirements.txt -r ai-service/scraping/requirements.txt
   npm --prefix server install
   npm --prefix client install
   ```

4. Create the tables and load the scraped professors:

   ```bash
   npm --prefix server run migrate
   python test_postgres_loader.py professors_live_run.jsonl
   ```

5. Start each service in its own terminal:

   ```bash
   source .venv/bin/activate && cd ai-service && python -m uvicorn app:app --port 8000
   npm --prefix server run dev
   npm --prefix client run dev
   ```

6. Check that everything works together: `node scripts/check_end_to_end.js`

On a Mac, AirPlay Receiver can already be using port 5000. If so, set `PORT=5001` in `.env`, change
`VITE_API_BASE_URL` to match, and run `node scripts/check_end_to_end.js http://localhost:5001`.

More detail: [server](server/README.md), [backend API](docs/backend_api.md),
[AI service API](docs/api_documentation.md), [database](docs/database_schema.md).
