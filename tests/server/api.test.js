// Runs the real API against a throwaway database and a stand-in AI service.
// Needs TEST_DATABASE_URL, with "test" in the database name because the tables are emptied.
const assert = require('node:assert/strict');
const http = require('node:http');
const { after, before, beforeEach, test } = require('node:test');
const path = require('node:path');

const { strToU8, zipSync } = require(require.resolve('fflate', { paths: [path.resolve(__dirname, '../../server')] }));

const databaseUrl = process.env.TEST_DATABASE_URL || '';
if (!databaseUrl || !new URL(databaseUrl).pathname.includes('test')) {
  throw new Error('Set TEST_DATABASE_URL to a database with "test" in its name.');
}

const PASSWORD = 'correct horse battery';
const AI_KEY = 'internal-test-key';
let api;
let pool;
let server;
let aiServer;
let aiReply;
let aiRequests;

async function call(method, path, { token, body, raw } = {}) {
  const response = await fetch(`${api}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: raw ?? (body && JSON.stringify(body)),
  });
  return { status: response.status, body: await response.json() };
}

async function signUp(email = 'asha@example.com', extra = {}) {
  const { status, body } = await call('POST', '/api/auth/register', {
    body: { name: 'Asha Verma', email, password: PASSWORD, ...extra },
  });
  assert.equal(status, 201, JSON.stringify(body));
  return body.data;
}

async function addProfessor(id, fields = {}) {
  const row = { full_name: `Dr. ${id}`, institution_short: 'NITT', tracks: ['CSE'], research_areas: [], status: 'verified', ...fields };
  await pool.query(
    `INSERT INTO professors (source_key, full_name, institution, institution_short, tracks, research_areas, status, payload,
       accepting_students, research_domains, projects)
     VALUES ($1, $2, 'NIT', $3, $4, $5, $6, '{"private":true}', $7, $8, $9)`,
    [
      id, row.full_name, row.institution_short, JSON.stringify(row.tracks), JSON.stringify(row.research_areas), row.status,
      row.accepting_students ?? null, JSON.stringify(row.research_domains ?? []), JSON.stringify(row.projects ?? []),
    ]
  );
}

const ids = (response) => response.body.data.map((professor) => professor.id);

before(async () => {
  aiServer = http.createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      aiRequests.push({ path: req.url, key: req.headers['x-internal-key'], body: JSON.parse(body) });
      const reply = typeof aiReply === 'function' ? aiReply() : aiReply;
      res.writeHead(reply.status, { 'Content-Type': 'application/json' });
      res.end(reply.raw ?? JSON.stringify(reply.body));
    });
  });
  await new Promise((resolve) => aiServer.listen(0, resolve));

  Object.assign(process.env, {
    DATABASE_URL: databaseUrl,
    PROFESSOR_DATABASE_URL: '',
    JWT_SECRET: 'test-secret-that-is-long-enough-to-use',
    AI_SERVICE_URL: `http://127.0.0.1:${aiServer.address().port}`,
    AI_INTERNAL_KEY: AI_KEY,
    AI_SERVICE_TIMEOUT_SECONDS: '5',
    AUTH_RATE_LIMIT: '1000',
    AI_RATE_LIMIT: '4',
    RESUME_RATE_LIMIT: '4',
    PROFESSOR_RETRIEVAL_SOURCE: 'mock',
  });
  pool = require('../../server/config/database');
  const app = require('../../server/app');
  await new Promise((resolve) => (server = app.listen(0, resolve)));
  api = `http://127.0.0.1:${server.address().port}`;
});

beforeEach(async () => {
  await pool.query('TRUNCATE users, professors, scrape_runs');
  aiRequests = [];
  aiReply = { status: 200, body: {} };
});

after(async () => {
  server?.close();
  aiServer?.close();
  if (pool) await pool.closeAll();
});

test('register, log in and read the profile', async () => {
  const { user } = await signUp('Asha@Example.com');
  const login = await call('POST', '/api/auth/login', { body: { email: 'ASHA@example.com', password: PASSWORD } });
  assert.equal(login.status, 200);

  const me = await call('GET', '/api/users/me', { token: login.body.data.token });
  assert.equal(me.status, 200);
  assert.deepEqual(me.body.data, user);
  assert.deepEqual(Object.keys(user), [
    'id', 'name', 'email', 'role', 'academic_year', 'course_or_department', 'technical_skills',
    'previous_projects', 'research_interests', 'previous_research_experience', 'target_goal',
    'target_goal_details', 'available_time', 'created_at', 'updated_at',
  ]);
  assert.equal(user.email, 'asha@example.com');
  assert.equal(user.role, 'student');
  assert.deepEqual(user.technical_skills, []);
});

test('rejects bad sign-ups and logins', async () => {
  await signUp();
  const duplicate = await call('POST', '/api/auth/register', {
    body: { name: 'B', email: 'ASHA@example.com', password: PASSWORD },
  });
  assert.deepEqual([duplicate.status, duplicate.body.code], [409, 'email_taken']);

  const invalid = [
    { name: 'B', email: 'nope', password: PASSWORD },
    { name: 'B', email: 'b@example.com', password: 'short' },
    { name: 'B', email: 'b@example.com', password: 'é'.repeat(40) },
    { name: ' ', email: 'b@example.com', password: PASSWORD },
    { name: 'B', email: 'b@example.com', password: PASSWORD, role: 'admin' },
  ];
  for (const body of invalid) {
    const response = await call('POST', '/api/auth/register', { body });
    assert.deepEqual([response.status, response.body.code], [400, 'validation_error']);
  }

  for (const body of [
    { email: 'asha@example.com', password: 'wrong password' },
    { email: 'nobody@example.com', password: PASSWORD },
  ]) {
    const response = await call('POST', '/api/auth/login', { body });
    assert.deepEqual([response.status, response.body.code], [401, 'invalid_credentials']);
  }
});

test('protected routes need a valid token of an existing user', async () => {
  const jwt = require('../../server/node_modules/jsonwebtoken');
  const { token, user } = await signUp();
  const expired = jwt.sign({}, process.env.JWT_SECRET, { subject: user.id, expiresIn: -1 });
  const forged = jwt.sign({}, 'some-other-secret', { subject: user.id });

  for (const bad of [undefined, 'garbage', expired, forged]) {
    const response = await call('GET', '/api/users/me', { token: bad });
    assert.deepEqual([response.status, response.body.code], [401, 'unauthorized']);
  }
  for (const [method, path] of [
    ['PATCH', '/api/users/me'], ['GET', '/api/professors'], ['GET', '/api/professors/x'],
    ['GET', '/api/institutions'],
    ['POST', '/api/ai/chat'], ['POST', '/api/ai/match'],
  ]) {
    assert.equal((await call(method, path)).status, 401, `${method} ${path}`);
  }
  await pool.query('DELETE FROM users');
  assert.equal((await call('GET', '/api/users/me', { token })).status, 401);
});

test('updates only the fields that are sent', async () => {
  const { token } = await signUp();
  const update = (body) => call('PATCH', '/api/users/me', { token, body });

  const first = await update({ technical_skills: ['Python', ' python ', '', 'C++'], target_goal: 'research_internship', academic_year: '2nd year' });
  assert.equal(first.status, 200);
  assert.deepEqual(first.body.data.technical_skills, ['Python', 'C++']);

  const second = await update({ academic_year: null });
  assert.equal(second.body.data.academic_year, null);
  assert.equal(second.body.data.target_goal, 'research_internship');

  for (const body of [{}, { email: 'x@example.com' }, { role: 'professor' }, { target_goal: 'fame' }, { name: null }, { academic_year: 'a\0b' }]) {
    assert.equal((await update(body)).status, 400, JSON.stringify(body));
  }
});

test('lists, filters, searches and pages professors', async () => {
  const { token } = await signUp();
  await addProfessor('sha256:a', { full_name: 'Dr. Anu', tracks: ['AI_ML', 'CSE'], research_areas: ['Computer vision'] });
  await addProfessor('sha256:b', { full_name: 'Dr. Bela', institution_short: 'IITK' });
  await addProfessor('sha256:c', { full_name: 'Dr. 100% Chitra', tracks: ['ECE_EE'] });
  await addProfessor('sha256:d', { full_name: 'Dr. Old', status: 'stale' });
  const list = (query) => call('GET', `/api/professors${query}`, { token });

  const all = await list('');
  assert.deepEqual(ids(all), ['sha256:c', 'sha256:a', 'sha256:b']);
  assert.deepEqual([all.body.page, all.body.limit, all.body.total], [1, 20, 3]);
  assert.equal('payload' in all.body.data[0], false);

  assert.deepEqual(ids(await list('?track=AI_ML')), ['sha256:a']);
  assert.deepEqual(ids(await list('?institution=iitk')), ['sha256:b']);
  assert.deepEqual(ids(await list('?q=VISION')), ['sha256:a']);
  assert.deepEqual(ids(await list('?q=bela')), ['sha256:b']);
  assert.deepEqual(ids(await list('?q=%25')), ['sha256:c']);
  assert.deepEqual(ids(await list('?track=CSE&institution=NITT')), ['sha256:a']);
  const page = await list('?page=2&limit=2');
  assert.deepEqual([ids(page), page.body.total], [['sha256:b'], 3]);
  for (const query of ['?track=AI/ML', '?limit=101', '?page=0', '?page=x']) {
    assert.equal((await list(query)).status, 400, query);
  }

  const one = await call('GET', `/api/professors/${encodeURIComponent('sha256:a')}`, { token });
  assert.equal(one.body.data.full_name, 'Dr. Anu');
  assert.equal((await call('GET', '/api/professors/sha256:d', { token })).status, 404);
});

test('lists institutions with counts from every professor', async () => {
  const { token } = await signUp();
  assert.deepEqual((await call('GET', '/api/institutions', { token })).body, { data: [], total: 0 });

  await addProfessor('a', { institution_short: 'NITT', tracks: ['CSE'], research_areas: ['Vision', 'Robotics'], accepting_students: true });
  await addProfessor('b', { institution_short: 'nitt', tracks: ['AI_ML', 'CSE'], research_areas: ['vision'] });
  await addProfessor('c', { institution_short: 'NITT', status: 'stale', tracks: ['ECE_EE'] });
  await addProfessor('d', { institution_short: 'IITK', tracks: [], accepting_students: false });
  const { status, body } = await call('GET', '/api/institutions', { token });
  assert.equal(status, 200, JSON.stringify(body));
  assert.equal(body.total, 2);
  assert.deepEqual({ ...body.data[0], code: body.data[0].code.toUpperCase(), research_areas: body.data[0].research_areas.map((a) => a.toLowerCase()) }, {
    code: 'NITT', name: 'NIT', country: 'India', professor_count: 2, accepting_students_count: 1,
    tracks: ['AI_ML', 'CSE'], research_areas: ['vision', 'robotics'],
  });
  assert.deepEqual([body.data[1].code, body.data[1].tracks, body.data[1].research_areas], ['IITK', [], []]);

  // More than one page of professors is still counted in full.
  for (let i = 0; i < 120; i += 1) await addProfessor(`many-${i}`, { institution_short: 'IITK' });
  assert.equal((await call('GET', '/api/institutions', { token })).body.data[0].professor_count, 121);
});

test('matching gets projects and domains, but they are not in the response', async () => {
  const { token } = await signUp();
  await call('PATCH', '/api/users/me', { token, body: { technical_skills: ['Python'] } });
  await addProfessor('sha256:a', {
    research_domains: ['SECURITY_PRIVACY'],
    projects: [{ title: 'Secure voting', status: 'ongoing' }, { title: 'x'.repeat(5000) }, ...Array(80).fill({ title: 'More' })],
  });
  aiReply = { status: 200, body: [{ professor_id: 'sha256:a', score: 50, reason: 'ok' }] };
  const { body } = await call('POST', '/api/ai/match', { token, body: {} });

  const [sent] = aiRequests[0].body.professors;
  assert.deepEqual(sent.research_domains, ['SECURITY_PRIVACY']);
  assert.equal(sent.projects[0], 'Secure voting');
  assert.equal(sent.projects.length, 50);
  assert.ok(sent.projects.every((project) => project.length <= 1000));
  assert.equal(body.data[0].professor.id, 'sha256:a');
  assert.equal('projects' in body.data[0].professor, false);
  assert.equal('research_domains' in body.data[0].professor, false);
});

test('roadmap endpoint is removed', async () => {
  const { token } = await signUp();
  const response = await call('POST', '/api/ai/roadmap', { token });
  assert.deepEqual([response.status, response.body.code], [404, 'not_found']);
});

test('chat sends bounded professor context from retrieval and no email', async () => {
  const { token } = await signUp();
  aiReply = { status: 200, body: { reply: 'Grounded answer.', model: 'llama3.1:8b' } };
  const response = await call('POST', '/api/ai/chat', {
    token,
    body: { message: 'Find professors working in computer vision in India' },
  });
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { data: { reply: 'Grounded answer.', model: 'llama3.1:8b' } });
  assert.equal(aiRequests[0].path, '/ai/chat');
  assert.equal(aiRequests[0].key, AI_KEY);
  const sent = aiRequests[0].body;
  assert.equal(sent.message, 'Find professors working in computer vision in India');
  assert.ok(Array.isArray(sent.professors));
  assert.ok(sent.professors.length > 0 && sent.professors.length <= 5);
  for (const professor of sent.professors) {
    assert.equal(typeof professor.name, 'string');
    assert.equal('email' in professor, false);
    assert.ok((professor.research_areas || []).length <= 5);
  }
});

test('chat still works when retrieval finds no professors', async () => {
  const { token } = await signUp('second@example.com');
  aiReply = { status: 200, body: { reply: 'General answer.', model: 'llama3.1:8b' } };
  const response = await call('POST', '/api/ai/chat', {
    token,
    body: { message: 'How do I write a literature review?' },
  });
  assert.equal(response.status, 200);
  assert.deepEqual(aiRequests[0].body.professors, []);
});

test('match filters in the database, then ranks what the AI returns', async () => {
  const { token } = await signUp();
  await call('PATCH', '/api/users/me', { token, body: { research_interests: ['Vision'] } });
  await addProfessor('sha256:a', { tracks: ['AI_ML'] });
  await addProfessor('sha256:b', { tracks: ['AI_ML'] });
  await addProfessor('sha256:c');
  aiReply = {
    status: 200,
    body: [
      { professor_id: 'sha256:a', score: 40, reason: 'ok' },
      { professor_id: 'sha256:b', score: 90, reason: 'great' },
      { professor_id: 'sha256:b', score: 10, reason: 'repeat' },
      { professor_id: 'sha256:invented', score: 99, reason: 'made up' },
    ],
  };
  const response = await call('POST', '/api/ai/match', { token, body: { track: 'AI_ML' } });
  assert.equal(response.status, 200);
  assert.deepEqual(response.body.data.map((m) => [m.professor_id, m.score, m.professor.id]), [
    ['sha256:b', 90, 'sha256:b'], ['sha256:a', 40, 'sha256:a'],
  ]);
  assert.deepEqual(aiRequests[0].body.professors.map((p) => p.id), ['sha256:a', 'sha256:b']);

  // The limit applies after ranking, so the best match survives even if it is last by name.
  const top = await call('POST', '/api/ai/match', { token, body: { track: 'AI_ML', limit: 1 } });
  assert.deepEqual(top.body.data.map((m) => m.professor_id), ['sha256:b']);
  assert.equal(aiRequests.at(-1).body.professors.length, 2);

  const none = await call('POST', '/api/ai/match', { token, body: { track: 'ECE_EE' } });
  assert.deepEqual([none.body, aiRequests.length], [{ data: [] }, 2]);

  aiReply = { status: 200, body: { wrong: 'shape' } };
  const wrong = await call('POST', '/api/ai/match', { token, body: {} });
  assert.deepEqual([wrong.status, wrong.body.code], [502, 'ai_bad_response']);
});

test('translates AI service failures', async () => {
  const cases = [
    [{ status: 429, body: { code: 'ai_quota_exceeded', detail: 'Quota.' } }, 429, 'ai_quota_exceeded'],
    [{ status: 404, body: { detail: 'Not Found' } }, 501, 'ai_feature_unavailable'],
    [{ status: 401, body: { code: 'unauthorized', detail: 'Bad key.' } }, 502, 'ai_key_rejected'],
    [{ status: 422, body: { detail: [{ msg: 'bad' }] } }, 502, 'ai_bad_response'],
  ];
  const { token } = await signUp();
  for (const [reply, status, code] of cases) {
    aiReply = reply;
    const response = await call('POST', '/api/ai/chat', { token, body: { message: 'Hi' } });
    assert.deepEqual([response.status, response.body.code], [status, code]);
  }
  // The fifth request is over AI_RATE_LIMIT, and another user is not affected.
  const limited = await call('POST', '/api/ai/chat', { token, body: { message: 'Hi' } });
  assert.deepEqual([limited.status, limited.body.code], [429, 'rate_limited']);

  aiReply = { status: 200, raw: '<html>' };
  const other = await signUp('other@example.com');
  const html = await call('POST', '/api/ai/chat', { token: other.token, body: { message: 'Hi' } });
  assert.deepEqual([html.status, html.body.code], [502, 'ai_bad_response']);
});

test('returns JSON errors for bad JSON and unknown routes', async () => {
  const badJson = await call('POST', '/api/auth/login', { raw: '{oops' });
  assert.deepEqual([badJson.status, badJson.body.code], [400, 'invalid_json']);
  const missing = await call('GET', '/api/nothing');
  assert.deepEqual([missing.status, missing.body.code], [404, 'not_found']);
});

test('a resume suggests profile details without saving them', async () => {
  const { token } = await signUp();
  const upload = async (body, headers = { Authorization: `Bearer ${token}` }) => {
    const response = await fetch(`${api}/api/users/me/resume`, { method: 'POST', headers, body });
    return { status: response.status, body: await response.json() };
  };
  const resume = zipSync({
    'word/document.xml': strToU8(
      ['EDUCATION', 'B.Tech Computer Science, Example College, 2020 - 2024', 'SKILLS', 'Python, PyTorch, Docker, Linux']
        .map((text) => `<w:p><w:r><w:t>${text}</w:t></w:r></w:p>`)
        .join('')
    ),
  });

  assert.equal((await upload(resume, {})).status, 401);

  const { status, body } = await upload(resume);
  assert.equal(status, 200, JSON.stringify(body));
  assert.deepEqual(body.data.profile, {
    academic_year: 'Graduated in 2024',
    course_or_department: 'B.Tech Computer Science',
    technical_skills: ['Python', 'PyTorch', 'Docker', 'Linux'],
  });
  assert.ok(body.data.missing.includes('target_goal'));
  assert.deepEqual((await call('GET', '/api/users/me', { token })).body.data.technical_skills, []);

  const saved = await call('PATCH', '/api/users/me', { token, body: body.data.profile });
  assert.equal(saved.status, 200);
  assert.equal(saved.body.data.course_or_department, 'B.Tech Computer Science');

  assert.equal((await upload('not a resume')).body.code, 'resume_unsupported_type');
  assert.equal((await upload(new Uint8Array(6 * 1024 * 1024))).body.code, 'body_too_large');
  assert.equal((await upload()).body.code, 'resume_missing');
  assert.equal((await upload(resume)).body.code, 'rate_limited');
});
