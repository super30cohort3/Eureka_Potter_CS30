// Professor repository used by the research chatbot (RAG).
//
// The chatbot and aiService only call `repository.retrieve(message, { limit })`.
// - PostgresProfessorRepository uses the existing pg pool and the schema from
//   migration 002 (country, research_domains, projects, opening_summary, ...).
// - MockProfessorRepository reads the scraper fixture JSONL file. Tests use it
//   so retrieval can run without a database.
//
// Both return bounded professor context objects (no email) for the AI service.

const fs = require('node:fs');
const path = require('node:path');
const { professorPool: pool } = require('../config/database');
const env = require('../config/env');
const {
  FIELD_WEIGHTS,
  escapeLike,
  extractSearchTerms,
  mapRowToContext,
  scoreRow,
} = require('../utils/professorSearch');

const SELECT_COLUMNS = `source_key, full_name, institution, institution_short, department_raw,
  country, tracks, research_areas, research_domains, projects, lab_name, opening_summary,
  profile_url, accepting_students`;

class PostgresProfessorRepository {
  constructor({ db = pool } = {}) {
    this.db = db;
  }

  async retrieve(message, { limit = env.professorRetrievalLimit } = {}) {
    const terms = extractSearchTerms(message);
    if (!terms.length || limit < 1) return [];

    const values = [];
    const scoreParts = [];
    const anyMatchConditions = [];

    for (const term of terms) {
      values.push(`%${escapeLike(term)}%`);
      const placeholder = `$${values.length}`;
      for (const { field, weight, json } of FIELD_WEIGHTS) {
        const column = json ? `COALESCE(${field}::text, '')` : `COALESCE(${field}, '')`;
        const condition = `${column} ILIKE ${placeholder}`;
        scoreParts.push(`CASE WHEN ${condition} THEN ${weight} ELSE 0 END`);
        anyMatchConditions.push(condition);
      }
    }

    values.push(limit);
    const sql = `SELECT ${SELECT_COLUMNS}, (${scoreParts.join(' + ')}) AS match_score
      FROM professors
      WHERE status <> 'stale' AND (${anyMatchConditions.join(' OR ')})
      ORDER BY match_score DESC, full_name ASC, source_key ASC
      LIMIT $${values.length}`;

    const { rows } = await this.db.query(sql, values);
    return rows
      .map(mapRowToContext)
      .filter(Boolean)
      .slice(0, limit);
  }
}

function readFixtureRows(fixturePath) {
  const content = fs.readFileSync(fixturePath, 'utf8');
  return content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

let fixtureCache = null;

class MockProfessorRepository {
  constructor({ rows, fixturePath } = {}) {
    if (rows) {
      this.rows = rows;
      return;
    }
    const resolved = fixturePath || env.mockProfessorsPath
      || path.resolve(__dirname, '../../ai-service/scraping/fixtures/professors_live_run.jsonl');
    if (!fixtureCache || fixtureCache.path !== resolved) {
      fixtureCache = { path: resolved, rows: readFixtureRows(resolved) };
    }
    this.rows = fixtureCache.rows;
  }

  async retrieve(message, { limit = env.professorRetrievalLimit } = {}) {
    const terms = extractSearchTerms(message);
    if (!terms.length || limit < 1) return [];

    return this.rows
      .filter((row) => row.status !== 'stale')
      .map((row) => ({ row, score: scoreRow(row, terms) }))
      .filter((item) => item.score > 0)
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        const byName = String(a.row.full_name || '').localeCompare(String(b.row.full_name || ''));
        if (byName !== 0) return byName;
        return String(a.row.source_key || '').localeCompare(String(b.row.source_key || ''));
      })
      .slice(0, limit)
      .map((item) => mapRowToContext(item.row))
      .filter(Boolean);
  }
}

function getProfessorRepository() {
  if (env.professorRetrievalSource === 'mock') return new MockProfessorRepository();
  return new PostgresProfessorRepository();
}

module.exports = {
  MockProfessorRepository,
  PostgresProfessorRepository,
  getProfessorRepository,
};
