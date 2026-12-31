// Resume reading and parsing. The files are built here, so no real resume is in the repository.
const assert = require('node:assert/strict');
const path = require('node:path');
const { test } = require('node:test');
const { deflateSync } = require('node:zlib');

const server = path.resolve(__dirname, '../../server');
const { zipSync, strToU8 } = require(require.resolve('fflate', { paths: [server] }));
const { parseResume } = require('../../server/utils/resumeParser');
const { readResume } = require('../../server/services/resumeText');

const NOW = new Date('2026-12-31');
const parse = (lines) => parseResume(lines.map((line) => (typeof line === 'string' ? { text: line, x: 0, end: 0 } : line)), NOW);

// A one-page PDF with each [x, text] on its own row.
function pdf(rows) {
  const text = rows
    .map(([x, value], i) => `BT /F1 11 Tf ${x} ${760 - i * 16} Td (${value.replace(/[()\\]/g, '\\$&')}) Tj ET`)
    .join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let file = '%PDF-1.4\n';
  const offsets = objects.map((object, i) => {
    const offset = file.length;
    file += `${i + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const start = file.length;
  file += `xref\n0 6\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  return Buffer.from(`${file}trailer << /Size 6 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`, 'latin1');
}

const paragraph = (text, bullet) => `<w:p>${bullet ? '<w:pPr><w:numPr/></w:pPr>' : ''}<w:r><w:t>${text}</w:t></w:r></w:p>`;
const docx = (body) => Buffer.from(zipSync({ 'word/document.xml': strToU8(`<w:document><w:body>${body}</w:body></w:document>`) }));

const RESUME = [
  [50, 'Asha Verma'],
  [50, 'EDUCATION'],
  [50, 'Example Institute of Technology, Aug 2025 - May 2029'],
  [50, 'B.Tech in Computer Science and Engineering, CGPA: 9.1/10'],
  [50, 'Class XII, CBSE, 2025'],
  [50, 'EXPERIENCE'],
  [50, 'Research Intern'],
  [70, 'Reviewed 25 papers on medical imaging.'],
  [50, 'Web Intern'],
  [70, 'Wrote REST APIs.'],
  [50, 'PROJECTS'],
  [50, 'Crop Disease Detector'],
  [70, 'Trained a CNN on leaf photos.'],
  [50, 'Campus Carpool'],
  [70, 'Matches students on the same route.'],
  [50, 'TECHNICAL SKILLS'],
  [50, 'Languages: Python, C++, SQL (PostgreSQL)'],
  [50, 'Tools: Git, Docker'],
  [50, 'RESEARCH INTERESTS'],
  [50, 'Computer vision, medical imaging'],
  [50, 'HOBBIES'],
  [50, 'Chess, Reading'],
];

test('a PDF resume fills every field a resume can hold', async () => {
  assert.deepEqual(parseResume(await readResume(pdf(RESUME)), NOW), {
    academic_year: '2nd year',
    course_or_department: 'B.Tech Computer Science and Engineering',
    technical_skills: ['Python', 'C++', 'SQL', 'PostgreSQL', 'Git', 'Docker'],
    previous_projects: ['Crop Disease Detector: Trained a CNN on leaf photos.', 'Campus Carpool: Matches students on the same route.'],
    research_interests: ['Computer vision', 'medical imaging'],
    previous_research_experience: 'Research Intern\nReviewed 25 papers on medical imaging.',
  });
});

test('a Word resume is read, with its bullets and special characters', async () => {
  const file = docx(
    [
      paragraph('Education'),
      paragraph('B.E. Electronics &amp; Communication Engineering, Example College, 2023-27'),
      paragraph('Skills'),
      paragraph('Verilog, MATLAB', true),
      paragraph('Signal Processing', true),
      paragraph('Projects'),
      paragraph('Smart Irrigation'),
      paragraph('Uses an ESP32.', true),
      paragraph('Line Follower'),
      paragraph('Built with Arduino.', true),
    ].join('')
  );
  assert.deepEqual(parseResume(await readResume(file), NOW), {
    academic_year: '4th year',
    course_or_department: 'B.E. Electronics & Communication Engineering',
    technical_skills: ['Verilog', 'MATLAB', 'Signal Processing'],
    previous_projects: ['Smart Irrigation: Uses an ESP32.', 'Line Follower: Built with Arduino.'],
  });
});

test('a LinkedIn PDF export', () => {
  const profile = parse([
    'Contact', 'www.linkedin.com/in/example (LinkedIn)', 'Top Skills', 'Machine Learning', 'Python (Programming Language)',
    'Languages', 'English (Full Professional)', 'Rahul Nair', 'Summary', 'I like language models.', 'Experience',
    'Example Labs', 'Undergraduate Research Assistant', 'June 2026 - Present (7 months)', 'Speech recognition for Kannada.',
    'Example Club', 'Member', 'August 2024 - Present (2 years 5 months)', 'Education', 'IIIT Example',
    'Bachelor of Technology - BTech, Computer Science · (August 2024 - May 2028)', 'Page 1 of 1',
  ]);
  assert.deepEqual(profile, {
    academic_year: '3rd year',
    course_or_department: 'B.Tech Computer Science',
    technical_skills: ['Machine Learning', 'Python'],
    previous_research_experience:
      'Example Labs\nUndergraduate Research Assistant\nJune 2026 - Present (7 months)\nSpeech recognition for Kannada.',
  });
});

test('a sentence that wraps is joined, and a new entry is not', () => {
  const at = (text, x = 50) => ({ text, x, end: x + text.length * 5 });
  const profile = parse([
    at('EDUCATION'),
    at('Example Institute of Technology and Applied Sciences, Kolkata'),
    at('B.Tech Computer Science'),
    at('PROJECTS'),
    at('Rail Delays'),
    at('Predicts how late a train will be from weather, route and past', 70),
    at('delays.', 70),
  ]);
  assert.equal(profile.course_or_department, 'B.Tech Computer Science');
  assert.deepEqual(profile.previous_projects, ['Rail Delays: Predicts how late a train will be from weather, route and past delays.']);
});

test('skills written as sentences under sub-headings', () => {
  const profile = parse([
    'SKILLS', 'Core CS', '• Programming languages: C, C++', 'Web Development', '• Frontend development using HTML and CSS',
    '• JavaScript (DOM manipulation)', 'EXTRACURRICULAR AND CREATIVE ACHIEVEMENTS', 'Fine Arts', '• Painting, dance',
  ]);
  assert.deepEqual(profile.technical_skills, ['C', 'C++', 'HTML', 'CSS', 'JavaScript', 'DOM manipulation']);
});

test('project links are removed and ordinary words are kept', () => {
  const profile = parse([
    'PROJECTS', 'Coupon Wallet | Firebase   Link', '• Reads the brand, code, expiry from photos', 'Personal Website   GitHub', '• Built with React',
  ]);
  assert.deepEqual(profile.previous_projects, [
    'Coupon Wallet | Firebase: Reads the brand, code, expiry from photos',
    'Personal Website: Built with React',
  ]);
});

test('courses and years', () => {
  const course = (...lines) => {
    const { course_or_department: name, academic_year: year } = parse(['EDUCATION', ...lines]);
    return [name, year];
  };
  assert.deepEqual(course('M.Tech (VLSI Design), NIT Example, 2026-2028', 'B.Tech Electronics, Example College, 2022-2026'), ['M.Tech VLSI Design', '1st year']);
  assert.deepEqual(course('Integrated M.Tech in Artificial Intelligence (2023 - 2028)'), ['Integrated M.Tech Artificial Intelligence', '4th year']);
  assert.deepEqual(course('B.Sc Physics, 2019 - 2022'), ['B.Sc Physics', 'Graduated in 2022']);
  assert.deepEqual(course('PhD in Computer Science, 2025 - Present'), ['PhD Computer Science', 'PhD, 2nd year']);
  assert.deepEqual(course('B.Tech CSE', 'Expected graduation: May 2029'), ['B.Tech CSE', '2nd year']);
  assert.deepEqual(course('B.Tech CSE, 5th semester'), ['B.Tech CSE', '3rd year']);
});

test('nothing is guessed when the file does not say it', () => {
  assert.deepEqual(parse(['Zoya Khan', 'I taught first year students and like Express trains to Go home.', 'INTERESTS', 'Football']).research_interests, undefined);
  assert.deepEqual(parse(['A page about gardening', 'Water the plants every day.']), {});
});

test('files that cannot be read get a clear error', async () => {
  const fails = (file, status, code) => assert.rejects(readResume(file), (error) => error.status === status && error.code === code);
  await fails(undefined, 400, 'resume_missing');
  await fails(Buffer.from('just some text'), 415, 'resume_unsupported_type');
  await fails(Buffer.from('%PDF-1.4 broken'), 422, 'resume_unreadable');
  await fails(Buffer.from(zipSync({ 'other.txt': strToU8('hello') })), 422, 'resume_unreadable');
  await fails(pdf([[50, '']]), 422, 'resume_no_text');
  // 60 KB that unpacks to 60 MB.
  await fails(docx(' '.repeat(60 * 1024 * 1024)), 422, 'resume_unreadable');
});

test('a small PDF that unpacks into gigabytes is stopped before the server runs out of memory', async () => {
  const content = deflateSync(Buffer.alloc(1024 ** 3, ' '));
  const head = '%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n';
  const page = '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R >>\nendobj\n';
  const stream = `4 0 obj\n<< /Length ${content.length} /Filter /FlateDecode >>\nstream\n`;
  const file = Buffer.concat([
    Buffer.from(head + page + stream),
    content,
    Buffer.from('\nendstream\nendobj\ntrailer << /Root 1 0 R >>\n%%EOF'),
  ]);
  const before = process.memoryUsage.rss();
  let peak = before;
  const watch = setInterval(() => (peak = Math.max(peak, process.memoryUsage.rss())), 10);
  await assert.rejects(readResume(file), (error) => error.code === 'resume_unreadable');
  clearInterval(watch);
  assert.ok(peak - before < 500 * 1024 ** 2, `memory grew by ${Math.round((peak - before) / 1024 ** 2)} MB`);
});
