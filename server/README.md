# Server

Node.js + Express API backed by PostgreSQL. Needs Node 22 or newer.

## Setup

1. Create an empty PostgreSQL database, for example `createdb researchconnect`.
2. In the repository root, copy `.env.example` to `.env`. Set `DATABASE_URL` and `JWT_SECRET`.
3. In this folder:

   ```bash
   npm install
   npm run migrate
   npm run dev
   ```

4. Open http://localhost:5000/health.

On a Mac, AirPlay Receiver can already be using port 5000. If so, change `PORT` in `.env`,
and `VITE_API_BASE_URL` to match.

To load professors, run the scraper's Postgres loader with the same `DATABASE_URL`.

## Layout

| Folder | Contents |
| - | - |
| `routes/` | Every endpoint, in `index.js` |
| `controllers/` | Turn requests into responses |
| `services/` | Login, tokens and calls to the AI service |
| `models/` | SQL queries |
| `middleware/` | Login check, validation, rate limits and error handling |
| `database/migrations/` | Table definitions, applied in order by `npm run migrate` |

Never edit a migration that others have run. Add a new file instead.

## Tests

The tests empty their tables, so they need a separate database with "test" in its name.

```bash
createdb researchconnect_test
export TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/researchconnect_test
DATABASE_URL=$TEST_DATABASE_URL npm run migrate
npm test
```
