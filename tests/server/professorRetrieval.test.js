// Unit tests for professor retrieval (RAG) using the mock fixture repository.
// No database and no live model are needed for these tests.
const assert = require('node:assert/strict');
const { test } = require('node:test');

process.env.JWT_SECRET = 'test-secret-that-is-long-enough-to-use';
process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/not_used';
process.env.PROFESSOR_RETRIEVAL_SOURCE = 'mock';

const {
  MockProfessorRepository,
  PostgresProfessorRepository,
} = require('../../server/services/professorRepository');
const { extractSearchTerms } = require('../../server/utils/professorSearch');

const repository = new MockProfessorRepository();

test('extracts search terms and expands common abbreviations without query words', () => {
  assert.deepEqual(extractSearchTerms('Find professors working in computer vision in India'), [
    'computer',
    'vision',
    'india',
  ]);
  assert.deepEqual(extractSearchTerms('NLP in Canadian universities'), [
    'natural language processing',
    'canada',
  ]);
  assert.deepEqual(extractSearchTerms('How do I write a literature review?'), ['literature', 'review']);
  assert.deepEqual(extractSearchTerms('How do I start research?'), []);
});

test('retrieves computer vision professors in India (max 5, no email)', async () => {
  const results = await repository.retrieve('Find professors working in computer vision in India');
  assert.ok(results.length > 0 && results.length <= 5);
  assert.ok(results.some((p) => p.country === 'India' && p.research_areas.join(' ').toLowerCase().includes('vision')));
  for (const professor of results) {
    assert.equal(typeof professor.name, 'string');
    assert.equal('email' in professor, false);
    assert.ok(professor.research_areas.length <= 5);
    assert.ok(professor.projects.length <= 5);
  }
});

test('retrieves NLP professors in Canadian universities', async () => {
  const results = await repository.retrieve('Find professors working on NLP in Canadian universities');
  assert.ok(results.length > 0 && results.length <= 5);
  assert.ok(results.every((p) => p.country === 'Canada'));
  assert.ok(results.some((p) => {
    const text = [...p.research_areas, ...p.research_domains, p.lab_name || ''].join(' ').toLowerCase();
    return text.includes('natural language') || text.includes('linguistics');
  }));
});

test('retrieves professors related to healthcare AI', async () => {
  const results = await repository.retrieve('Find professors working on healthcare AI');
  assert.ok(results.length > 0 && results.length <= 5);
  const evidence = results.map((p) => [
    ...p.research_areas, ...p.research_domains, ...p.projects,
    p.lab_name || '', p.opening_summary || '',
  ].join(' ').toLowerCase());
  assert.ok(evidence.some((text) => /health|medical|medicine|clinical|biological/.test(text)));
  assert.ok(evidence.some((text) => /artificial intelligence|machine learning|ai\b/.test(text)));
});

test('returns an empty list when no records match', async () => {
  assert.deepEqual(await repository.retrieve('gluten free sourdough baking recipes'), []);
});

test('returns an empty list for a general question with no search terms', async () => {
  assert.deepEqual(await repository.retrieve('How do I start research?'), []);
});

test('excludes stale records and enforces the limit', async () => {
  const rows = [
    { source_key: 'a', full_name: 'Dr. Vision One', research_areas: ['Computer vision'], status: 'active' },
    { source_key: 'b', full_name: 'Dr. Vision Two', research_areas: ['Computer vision'], status: 'stale' },
    { source_key: 'c', full_name: 'Dr. Vision Three', research_areas: ['Computer vision'], status: 'active' },
  ];
  const repo = new MockProfessorRepository({ rows });
  const results = await repo.retrieve('computer vision', { limit: 1 });
  assert.deepEqual(results.map((p) => p.name), ['Dr. Vision One']);
});

test('bounds context fields and converts JSONB project objects to titles', async () => {
  const rows = [{
    source_key: 'x',
    full_name: 'Dr. Bounded',
    email: 'private@example.edu',
    research_areas: ['A', 'B', 'C', 'D', 'E', 'F'],
    projects: [{ title: 'Project one', status: 'past' }, { description: 'Project two' }, 'Project three'],
    opening_summary: 'x'.repeat(2000),
    status: 'active',
  }];
  const repo = new MockProfessorRepository({ rows });
  const [professor] = await repo.retrieve('Dr. Bounded', { limit: 5 });
  assert.deepEqual(professor.research_areas, ['A', 'B', 'C', 'D', 'E']);
  assert.deepEqual(professor.projects, ['Project one', 'Project two', 'Project three']);
  assert.equal(professor.opening_summary.length, 1000);
  assert.equal('email' in professor, false);
});

test('PostgreSQL repository uses parameterised SQL over the migration 002 fields', async () => {
  const queries = [];
  const fakeDb = {
    async query(sql, values) {
      queries.push({ sql, values });
      return {
        rows: [{
          source_key: 'p1',
          full_name: 'Dr. Vision Rao',
          country: 'India',
          research_areas: ['Computer vision'],
          email: 'ignored@example.edu',
        }],
      };
    },
  };
  const repo = new PostgresProfessorRepository({ db: fakeDb });
  const results = await repo.retrieve('computer vision in India', { limit: 5 });

  assert.equal(queries.length, 1);
  const { sql, values } = queries[0];
  assert.match(sql, /status <> 'stale'/);
  assert.match(sql, /COALESCE\(research_domains::text, ''\) ILIKE/);
  assert.match(sql, /COALESCE\(projects::text, ''\) ILIKE/);
  assert.match(sql, /ORDER BY match_score DESC/);
  assert.match(sql, /LIMIT \$4/);
  assert.equal(sql.includes('computer'), false);
  assert.equal(sql.includes('India'), false);
  assert.deepEqual(values, ['%computer%', '%vision%', '%india%', 5]);
  assert.equal(results.length, 1);
  assert.equal(results[0].name, 'Dr. Vision Rao');
  assert.equal('email' in results[0], false);
});

test('PostgreSQL repository does not query for a message with no search terms', async () => {
  let called = false;
  const repo = new PostgresProfessorRepository({ db: { async query() { called = true; } } });
  assert.deepEqual(await repo.retrieve('How do I start research?'), []);
  assert.equal(called, false);
});
