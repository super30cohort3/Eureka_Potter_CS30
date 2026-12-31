// Checks the running backend the way the frontend would use it.
// Start PostgreSQL, the AI service and the server first, then run:
//   node scripts/check_end_to_end.js [http://localhost:5000]
// It creates one test account. Chat makes a real call to the AI model.
const api = (process.argv[2] || 'http://localhost:5000').replace(/\/+$/, '');
let token;
let failures = 0;

async function call(method, path, body) {
  const response = await fetch(`${api}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const json = await response.json();
  if (!response.ok) throw new Error(`${response.status} ${json.code}: ${json.detail}`);
  return json;
}

// Each step returns a short summary, or throws if something is wrong.
async function step(name, run) {
  try {
    console.log(`PASS  ${name}: ${await run()}`);
  } catch (error) {
    failures += 1;
    console.log(`FAIL  ${name}: ${error.cause?.code || error.message}`);
  }
}

function expect(condition, message) {
  if (!condition) throw new Error(message);
}

async function main() {
  const email = `check-${Date.now()}@example.com`;
  const password = 'end-to-end check';

  await step('Register', async () => {
    const { data } = await call('POST', '/api/auth/register', { name: 'End to End Check', email, password });
    return data.user.email;
  });
  await step('Log in', async () => {
    ({ token } = (await call('POST', '/api/auth/login', { email, password })).data);
    return 'got a token';
  });
  await step('Save profile', async () => {
    await call('PATCH', '/api/users/me', {
      academic_year: '2nd year',
      course_or_department: 'B.Tech CSE',
      technical_skills: ['Python', 'C++'],
      previous_projects: ['Image classifier using CNNs'],
      research_interests: ['Machine learning', 'Computer vision'],
      target_goal: 'research_internship',
      available_time: '8 hours a week',
    });
    const { data } = await call('GET', '/api/users/me');
    expect(data.research_interests.length === 2, 'the saved profile did not come back');
    return `${data.research_interests.join(', ')}`;
  });
  await step('List professors', async () => {
    const { total } = await call('GET', '/api/professors');
    expect(total > 0, 'the professors table is empty, so load the professors first');
    return `${total} found`;
  });
  await step('Filter professors', async () => {
    const { data, total } = await call('GET', '/api/professors?track=AI_ML&limit=100');
    expect(data.length && data.every((professor) => professor.tracks.includes('AI_ML')), 'the track filter is wrong');
    return `${total} in AI_ML`;
  });
  await step('Institutions', async () => {
    const { data, total } = await call('GET', '/api/institutions');
    expect(total > 0, 'no institutions came back');
    return `${total} found, the largest is ${data[0].name} (${data[0].professor_count})`;
  });
  await step('Smart matching', async () => {
    const { data } = await call('POST', '/api/ai/match', {});
    expect(data.length, 'no matches came back');
    expect(data.every((match, i) => !i || data[i - 1].score >= match.score), 'matches are not sorted');
    return `best is ${data[0].professor.full_name} (${data[0].score}): ${data[0].reason}`;
  });
  await step('Chat', async () => {
    const { data } = await call('POST', '/api/ai/chat', { message: 'In one sentence, what is a literature review?' });
    expect(data.reply, 'the reply is empty');
    return `${data.model} said "${data.reply.slice(0, 80)}"`;
  });

  console.log(failures ? `\n${failures} check(s) failed.` : '\nEverything works.');
  process.exitCode = failures ? 1 : 0;
}

main();
