// Finds profile details in the text of a resume or a LinkedIn "Save to PDF" export.
//
// It works from headings and patterns, not from an AI model, so it also works while the AI service is
// offline, and it only returns what the file actually says. Anything it is unsure about is left out:
// the student reviews the suggestions before saving, and a gap is easier to notice than a wrong value.

const MONTHS = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
const DATE = `(?:(?:${MONTHS})\\.?,?\\s*['’]?|\\d{1,2}/)?(?:(?:19|20)\\d{2}|['’]\\d{2})`;
const DATE_RANGE = new RegExp(
  `\\(?\\b${DATE}\\s*(?:[-–—]|to|until)+\\s*(?:${DATE}|\\d{2}\\b|present|current|ongoing|now|expected)(?:\\s*\\([^)]*\\))?\\)?`,
  'gi'
);
const SINGLE_DATE = new RegExp(`(?:\\s{2,}|[|(,–—-]\\s*)(?:(?:${MONTHS})\\.?\\s*)?(?:19|20)\\d{2}\\)?\\s*$`, 'i');
const BULLET = /^\s*(?:[•●○◦▪■□►▶➢➤✓✔❖·∗*\u2212\uf0b7\uf0a7]|[-–—](?=\s)|o(?=\s+[A-Z]))\s*/;
const NUMBERED = /^\s*\(?\d{1,2}[.)]\s+/;
const URL_TEXT = /(?:https?:\/\/|www\.)\S+/gi;
// "Campus Carpool   Link" and "Campus Carpool | GitHub", but not "Personal Website".
const LINK_WORDS = /(?<=^|\s{2}|[|([,–—-]\s*)(?:github|gitlab|live demo|demo|link|website|source code|code|view project|certificate)(?=\s*(?:$|[|,\])]))/gi;

const HEADINGS = [
  ['education', /^(?:education(?:al)?(?: (?:background|qualifications?|details|history))?|academics?(?: (?:background|qualifications?|details|profile|record))?|qualifications?|scholastic (?:record|achievements?))$/],
  ['interests', /^(?:(?:research|academic) interests?|(?:areas?|fields?) of (?:research )?interests?|research (?:areas?|focus))$/],
  ['research', /^(?:research(?: (?:experience|work|projects?))?|(?:selected |research )?publications?(?: (?:and|&) (?:research|patents|presentations|conferences))?|(?:research )?papers?|research (?:and|&) publications?|publications (?:and|&) research)$/],
  ['skills', /^(?:(?:technical |top |key |core |relevant |computer |programming |software |hard )?skills?(?: ?(?:set|summary|highlights|(?:and|&) (?:tools|technologies|interests|abilities|expertise|competencies)))?|tech(?:nical)? (?:stack|proficienc(?:y|ies)|expertise|knowledge|competencies)|technologies|tools(?: (?:and|&) technologies)?|(?:core )?competencies|areas of expertise)$/],
  ['projects', /^(?:(?:academic |personal |key |selected |major |minor |technical |notable |course |relevant |side )?projects?(?: (?:work|experience|undertaken|details))?|projects? (?:and|&) \w+)$/],
  ['experience', /^(?:(?:work |professional |relevant |industry |industrial )?experiences?|(?:work|employment|professional) (?:history|background)|employment|internships?(?: experience| (?:and|&) (?:training|experience|work experience))?|(?:work )?experience (?:and|&) \w+|industrial training)$/],
  ['other', /^(?:(?:professional |career |profile |executive )?(?:summary|objective|profile|overview)|about(?: me)?|contact(?: (?:me|info|information|details))?|personal (?:details|information|profile)|(?:licenses? (?:and|&) )?certifi(?:cations?|cates?)(?: (?:and|&) .+)?|courses?(?:work)?|relevant course ?work|courses (?:and|&) certifications?|(?:honou?rs?|awards?|achievements?|accomplishments?|scholarships?)(?:[ -]?(?:and|&|,)?[ -]?(?:honou?rs?|awards?|achievements?|accomplishments?|certifications?|activities))*|(?:positions?|por)(?: of (?:responsibility|responsibilities))?|responsibilities|leadership(?: .+)?|(?:extra|co)[ -]?curriculars?(?: .+)?|activities|volunteer(?:ing|s)?(?: experience| work)?|languages?(?: known)?|hobbies(?: .+)?|interests(?: (?:and|&) .+)?|soft skills|strengths|references?|declaration|patents?|test scores|miscellaneous|links|workshops?(?: .+)?|conferences?(?: .+)?)$/],
];

// Words that show up in skill lists but are not skills.
const NOT_SKILLS = /^(?:basics?|beginner|intermediate|advanced|expert|proficient|familiar(?:ity)?|working knowledge|etc\.?|and|others?|programming languages?|languages?|tools?|frameworks?|libraries|databases?|technologies|platforms?|software|hardware|domains?|concepts?|coursework|soft skills|fluent|native|(?:full |limited |native )?.*\b(?:professional|bilingual|elementary)(?: proficiency| working)?|english|hindi|tamil|telugu|kannada|malayalam|marathi|bengali|gujarati|punjabi|urdu|odia|assamese|sanskrit|french|german|spanish|japanese|chinese|mandarin|korean)$/i;

// Used only when a resume has no skills section. Matched as whole words, in this exact case.
const KNOWN_SKILLS = ['Python', 'Java', 'JavaScript', 'TypeScript', 'C++', 'C#', 'Go', 'Rust', 'Kotlin', 'Swift', 'MATLAB', 'Verilog', 'VHDL', 'SystemVerilog', 'SQL', 'HTML', 'CSS', 'React', 'Angular', 'Vue', 'Node.js', 'Express', 'Next.js', 'Django', 'Flask', 'FastAPI', 'Spring Boot', 'TensorFlow', 'PyTorch', 'Keras', 'scikit-learn', 'Scikit-learn', 'OpenCV', 'NumPy', 'Pandas', 'pandas', 'Matplotlib', 'Hugging Face', 'LangChain', 'Machine Learning', 'Deep Learning', 'Computer Vision', 'Natural Language Processing', 'NLP', 'Generative AI', 'Reinforcement Learning', 'Data Structures', 'PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'Firebase', 'Docker', 'Kubernetes', 'AWS', 'Azure', 'GCP', 'Git', 'Linux', 'LaTeX', 'Arduino', 'Raspberry Pi', 'Embedded C', 'FPGA', 'Simulink', 'Cadence Virtuoso', 'LTspice', 'Xilinx Vivado', 'ROS', 'Tableau', 'Power BI', 'Figma'];

// [pattern, name shown, usual length in years]
const DEGREES = [
  [/\b(?:ph\.? ?d\.?|doctor(?:ate)? (?:of|in) philosophy|doctoral)(?![a-z])/i, 'PhD', 0],
  [/\b(?:integrated|dual degree|5[- ]year)\b/i, 'Integrated degree', 5],
  [/\b(?:m\.? ?tech\.?|master'?s? of technology)(?![a-z])/i, 'M.Tech', 2],
  [/\b(?:m\.e\.?|master'?s? of engineering)(?![a-z.])/i, 'M.E.', 2],
  [/\b(?:m\.? ?sc\.?|m\.s\.?|master'?s? of science)(?![a-z])/i, 'M.Sc', 2],
  [/\bMS\b/, 'MS', 2],
  [/\b(?:mca|m\.c\.a\.?|master'?s? of computer applications?)(?![a-z])/i, 'MCA', 2],
  [/\b(?:mba|m\.b\.a\.?|master'?s? of business administration)(?![a-z])/i, 'MBA', 2],
  [/\b(?:b\.? ?tech\.?|bachelor'?s? of technology)(?![a-z])/i, 'B.Tech', 4],
  [/\b(?:b\.e\.?|bachelor'?s? of engineering)(?![a-z.])|\bBE\b(?= )/i, 'B.E.', 4],
  [/\b(?:b\.? ?sc\.?|bachelor'?s? of science)(?![a-z])/i, 'B.Sc', 3],
  [/\bB\.?S\.?(?= (?:in|\()|,)/, 'BS', 4],
  [/\b(?:bca|b\.c\.a\.?|bachelor'?s? of computer applications?)(?![a-z])/i, 'BCA', 3],
  [/\b(?:b\.? ?arch\.?|bachelor'?s? of architecture)(?![a-z])/i, 'B.Arch', 5],
  [/\b(?:bachelor'?s?|undergraduate)(?: degree)?\b/i, "Bachelor's", 4],
  [/\bmaster'?s?(?: degree)?\b/i, "Master's", 2],
  [/\bdiploma\b/i, 'Diploma', 3],
];
const FIELD_OF_STUDY = /\b(?:computer|information|artificial|machine|data|electronics?|electrical|communications?|mechanical|civil|chemical|biotech\w*|bio\w*|instrumentation|mathematics|computing|physics|chemistry|statistics|vlsi|robotics|cyber\w*|software|aerospace|production|metallurg\w+|materials?|engineering|science|cse|ece|eee|aiml|ai|it|en?ergy|economics)\b/i;
const INSTITUTE = /\b(?:universit\w+|institute?s?|college|school|iit|nit|iiit|iisc|bits|academy|campus|vidyalaya)\b/i;

const clean = (value) => value.replace(/\s+/g, ' ').trim();
const trimEdges = (value) => clean(value).replace(/^[\s|,;:·•–—-]+|[\s|,;:·•–—-]+$/g, '');
const capitalize = (value) => value.charAt(0).toUpperCase() + value.slice(1);

function shorten(value, max) {
  if (value.length <= max) return value;
  return `${value.slice(0, max - 1).replace(/\s+\S*$/, '')}…`;
}

function headingOf(text) {
  let value = text.replace(BULLET, '').replace(NUMBERED, '').replace(/[:：_\s–—-]+$/, '').trim();
  // "E D U C A T I O N"
  if (/^(?:\S ){3,}\S$/.test(value)) value = value.replace(/ {2,}/g, '\0').replace(/ /g, '').replace(/\0/g, ' ');
  if (value.length > 45 || !/^[^a-z]/.test(value)) return null;
  const key = clean(value.toLowerCase().replace(/^[^a-z]+/, '').replace(/[/+]/g, ' & '));
  return HEADINGS.find(([, pattern]) => pattern.test(key))?.[0] || null;
}

// Joins a sentence that wraps onto the next line. A line wraps when the next word would not have fitted.
// Education and the lines above the first heading are lists of short facts, so they are left alone.
function joinWrapped(lines) {
  const joined = [];
  let last = null;
  let section = null;
  for (const line of lines) {
    const heading = headingOf(line.text);
    const previous = joined.at(-1);
    const right = last && Math.max(...lines.filter((other) => Math.abs(other.x - last.x) < 60).map((other) => other.end));
    const letter = last && (last.end - last.x) / last.text.length;
    const wraps =
      last?.end &&
      section &&
      section !== 'education' &&
      last.text.length >= 45 &&
      !/ {3,}/.test(last.text) &&
      !/(?:\b\d{4}|present|current)\W*$/i.test(last.text) && // A date ends its line.
      last.end + letter * (line.text.split(' ')[0].length + 1) > right &&
      line.x >= last.x - 4 &&
      !BULLET.test(line.text) &&
      !NUMBERED.test(line.text) &&
      !heading;
    if (wraps) previous.text = previous.text.endsWith('-') ? previous.text + line.text : `${previous.text} ${line.text}`;
    else joined.push({ ...line });
    last = line;
    section = heading || section;
  }
  return joined;
}

function splitSections(lines, isLinkedIn) {
  const sections = { top: [] };
  let current = 'top';
  const add = (name, line) => (sections[name] ||= []).push(line);
  for (const line of lines) {
    if (/^page \d+(?: of \d+)?$/i.test(line.text.trim())) continue;
    let heading = headingOf(line.text);
    // "Languages" under Skills usually means Python and C++, except on LinkedIn.
    if (current === 'skills' && !isLinkedIn && /^\W*languages?\W*$/i.test(line.text)) heading = 'skills';
    if (heading) {
      current = heading;
      add(current, null); // keeps two sections of the same kind apart
      continue;
    }
    // "Skills: Python, Java" on one line. Not inside a skills list, where "Tools: Git" is a sub-heading.
    const inline = line.text.match(/^([^:]{4,40}):\s+(\S.*)$/);
    const inlineHeading = inline && headingOf(inline[1]);
    if (inlineHeading && ['interests', 'skills'].includes(inlineHeading) && current !== 'skills') {
      current = inlineHeading;
      add(current, null);
      add(current, { ...line, text: inline[2] });
      continue;
    }
    add(current, line);
  }
  return sections;
}

const unique = (items) => [...new Map(items.map((item) => [item.toLowerCase(), item])).values()];

// Items longer than maxWords are sentences: readSentence returns the items found in one.
function splitList(lines, maxWords, readSentence = () => []) {
  return unique(
    lines
      .filter(Boolean)
      .flatMap(({ text }) =>
        text
          .replace(BULLET, '')
          .replace(/^[^,:()]{2,40}:\s*/, '') // "Tools: Git, Docker"
          .split(/[,;|•●·]| {3,}|\s\/\s|\s[–—-]\s/)
      )
      .map((item) => trimEdges(item).replace(/^and\s+/i, '').replace(/\.$/, ''))
      .flatMap((item) => (item.length > 60 || item.split(' ').length > maxWords ? readSentence(item) : item || []))
  );
}

function knownSkillsIn(text) {
  const escape = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return KNOWN_SKILLS.filter((skill) => new RegExp(`(?<![\\w+#.])${escape(skill)}(?![\\w+#]|\\.\\w)`).test(text));
}

function findSkills(section = [], allText) {
  // When the skills are bullets, the plain lines between them are sub-headings: "Web Development".
  const hasBullets = section.some((line) => line && BULLET.test(line.text));
  const flat = section
    .filter((line) => line && (!hasBullets || BULLET.test(line.text) || /[,:|]/.test(line.text)))
    // "Python (NumPy, Pandas)" lists three skills.
    .map((line) => ({ ...line, text: line.text.replace(/\(programming language\)/gi, '').replace(/\s*\(/g, ', ').replace(/\)/g, '') }));
  const listed = splitList(flat, 5, knownSkillsIn).filter((item) => !NOT_SKILLS.test(item) && /[a-z]/i.test(item));
  return (listed.length ? listed : unique(knownSkillsIn(allText))).slice(0, 50);
}

const yearOf = (text) => {
  const match = text.match(/(?:19|20)\d{2}/g);
  return match ? match.map(Number) : [];
};

function readPeriod(text) {
  const range = text.match(DATE_RANGE)?.[0];
  if (range) {
    const [first] = yearOf(range);
    const tail = range.split(/[-–—]|\bto\b|\buntil\b/i).slice(1).join(' ');
    const short = !yearOf(tail).length && tail.match(/(?:^|\D)(\d{2})(?!\d)/); // "2025-29"
    const end = yearOf(tail).at(-1) ?? (short ? Number(`${String(first).slice(0, 2)}${short[1]}`) : null);
    if (first) return { start: first, end };
  }
  const years = yearOf(text);
  return years.length ? { start: null, end: Math.max(...years) } : null;
}

function findDegree(lines) {
  const found = [];
  lines.forEach((line, index) => {
    if (!line || /\b(?:class|std\.?|grade)\s*(?:x|xi|xii|10|11|12)\b|\b(?:xii?|10|12)th\b|\b(?:hsc|ssc|cbse|icse|intermediate)\b/i.test(line.text)) return;
    let degree = DEGREES.find(([pattern]) => pattern.test(line.text));
    if (!degree) return;
    if (degree[1] === 'Integrated degree') {
      const [, name] = DEGREES.slice(2).find(([pattern]) => pattern.test(line.text)) || [];
      if (name) degree = [degree[0], `Integrated ${name}`, 5];
    }
    // The dates can sit on the same line, or next to the institute just above or below.
    const near = [line, lines[index - 1], lines[index + 1], lines[index + 2]];
    const period = near.map((other) => other && readPeriod(other.text)).find(Boolean) || null;
    found.push({ degree, line, next: lines[index + 1], period });
  });
  // The newest one is the current course.
  return found.sort((a, b) => (b.period?.end ?? b.period?.start ?? 0) - (a.period?.end ?? a.period?.start ?? 0))[0] || null;
}

function describeCourse({ degree: [pattern, name], line, next }) {
  const read = (text) => {
    let value = text.replace(DATE_RANGE, ' ').split(/ {3,}/).map((part) => part.trim()).find((part) => FIELD_OF_STUDY.test(part.replace(pattern, ''))) || '';
    value = value
      .replace(pattern, ' ')
      .replace(/\b(?:c?gpa|cpi|sgpa|percentage|score|aggregate|marks|grade)\b.*$/i, '')
      .replace(/\b(?:b\.? ?tech|m\.? ?tech|b\.?e|m\.?e|b\.?s\.?c?|m\.?s\.?c?|hons?\.?|honou?rs|degree)\b\.?/gi, ' ')
      .replace(/\(\s*\)|\d+(?:\.\d+)?(?:\s*\/\s*\d+|\s*%)?/g, ' ');
    // Keep the parts that name a subject, not the institute: "Computer Science, NIT Example".
    const parts = value.split(/[,|·•;]|\s[–—-]\s|\bat\b|\bfrom\b/).map((part) => trimEdges(part.replace(/^[()\s]*(?:in|of)\b/i, '')));
    const field = parts.find((part) => FIELD_OF_STUDY.test(part) && !INSTITUTE.test(part.split(' ')[0]));
    if (!field) return '';
    // Tables put the institute on the same line, after the subject.
    const words = field.split(' ');
    const stop = words.findIndex((word, i) => i > 0 && INSTITUTE.test(word));
    return trimEdges(stop > 0 ? words.slice(0, stop).join(' ') : field)
      .replace(/^in\s+/i, '')
      .replace(/^\(([^()]*)\)$/, '$1');
  };
  const field = read(line.text) || (next && !DEGREES.some(([other]) => other.test(next.text)) && !INSTITUTE.test(next.text) ? read(next.text) : '');
  return clean(`${name} ${field}`);
}

const ordinal = (n) => `${n}${['th', 'st', 'nd', 'rd'][n] || 'th'}`;
const ORDINAL_WORDS = { first: 1, second: 2, third: 3, fourth: 4, final: 'Final', '1st': 1, '2nd': 2, '3rd': 3, '4th': 4, '5th': 5, fifth: 5 };

function findAcademicYear(text, education, now) {
  const stated = text.match(/\b(1st|2nd|3rd|4th|5th|first|second|third|fourth|fifth|final)[ -]year\b/i);
  if (stated) {
    const value = ORDINAL_WORDS[stated[1].toLowerCase()];
    return value === 'Final' ? 'Final year' : `${ordinal(value)} year`;
  }
  const semester = text.match(/\b(\d)(?:st|nd|rd|th)[ -]sem(?:ester)?\b|\bsem(?:ester)?[ -](\d)\b/i);
  if (semester) return `${ordinal(Math.ceil((semester[1] || semester[2]) / 2) || 1)} year`;
  if (!education) return null;
  const [, name, length] = education.degree;
  const { start: givenStart, end } = education.period || {};
  const thisYear = now.getFullYear();
  // Indian academic years start around July.
  const session = now.getMonth() >= 6 ? thisYear : thisYear - 1;
  if (end && end <= session) return `Graduated in ${end}`;
  const start = givenStart ?? (end && length ? end - length : null);
  if (!start || start > session) return name === 'PhD' ? 'PhD' : null;
  const year = session - start + 1;
  if (name === 'PhD') return `PhD, ${ordinal(year)} year`;
  return year <= (length || 6) ? `${ordinal(year)} year` : null;
}

// Groups a section into entries: a title followed by its details.
function splitEntries(lines) {
  const entries = [];
  const marginOf = (block) => Math.min(...block.map((line) => line.x));
  let block = [];
  const flush = () => {
    if (!block.length) return;
    const margin = marginOf(block);
    const isBullet = (line) => BULLET.test(line.text);
    const allBullets = block.every((line) => isBullet(line) || NUMBERED.test(line.text) || line.x > margin + 4);
    let previous = null;
    for (const line of block) {
      const bullet = isBullet(line);
      const text = line.text.replace(BULLET, '').trim();
      const numbered = NUMBERED.test(line.text);
      const atMargin = line.x <= margin + 4;
      const starts =
        !entries.length ||
        !previous ||
        numbered ||
        (allBullets ? bullet && atMargin : !bullet && atMargin && /^[^a-z(]/.test(text) && text.length <= 120 && previous.detail);
      if (starts && text) entries.push({ title: text.replace(NUMBERED, ''), details: [] });
      else if (text) entries.at(-1).details.push(text);
      // After a bullet, an indented line or a full sentence, the next line at the margin is a new title.
      previous = { detail: !starts && (bullet || !atMargin || /[.!?]$/.test(text)) };
    }
    block = [];
  };
  for (const line of lines) {
    if (line) block.push(line);
    else flush();
  }
  flush();
  return entries;
}

function describeProject({ title, details }) {
  const name = trimEdges(
    title
      .split(/ {3,}/)[0]
      .replace(DATE_RANGE, ' ')
      .replace(SINGLE_DATE, ' ')
      .replace(URL_TEXT, ' ')
      .replace(LINK_WORDS, ' ')
      .replace(/\[\s*\]|\(\s*\)/g, ' ')
  );
  if (!/[a-z]{2}/i.test(name)) return null;
  const summary = trimEdges((details[0] || '').replace(DATE_RANGE, ' ').replace(URL_TEXT, ' '));
  return shorten(summary ? `${name}: ${capitalize(summary)}` : name, 300);
}

// LinkedIn lists the company, the role, then the dates, with nothing to mark where an entry begins.
function splitLinkedInJobs(lines) {
  const jobs = [];
  const isDates = ({ text }) => new RegExp(`^${DATE_RANGE.source}$`, 'i').test(text);
  const starts = lines.flatMap((line, i) => (isDates(line) ? [Math.max(0, /^\d+ (?:years?|months?)/.test(lines[i - 2]?.text) ? i - 3 : i - 2)] : []));
  starts.forEach((start, i) => {
    const [title, ...details] = lines.slice(start, starts[i + 1] ?? lines.length).map((line) => line.text.replace(BULLET, ''));
    if (title) jobs.push({ title, details });
  });
  return jobs;
}

function findResearch(sections, isLinkedIn) {
  const write = ({ title, details }) => [title, ...details].map((text) => clean(text.replace(/ {3,}/g, ', '))).join('\n');
  const jobs = isLinkedIn
    ? splitLinkedInJobs((sections.experience || []).filter(Boolean))
    : splitEntries(sections.experience || []);
  // The role is in the first lines: LinkedIn and some resumes put the company above it.
  const isResearch = ({ title, details }) =>
    [title, ...details.slice(0, 2)].some((text) => text.length <= 90 && /\bresearch(?:er)?\b/i.test(text));
  const entries = [...splitEntries(sections.research || []), ...jobs.filter(isResearch)];
  return entries.length ? shorten(entries.map(write).join('\n\n'), 3000) : null;
}

// lines: [{ text, x, end }] from resumeText.js. Returns only the profile fields it found.
function parseResume(rawLines, now = new Date()) {
  const isLinkedIn = rawLines.some(({ text }) => /\(LinkedIn\)/.test(text));
  const lines = joinWrapped(rawLines);
  const sections = splitSections(lines, isLinkedIn);
  const textOf = (part) => (part || []).filter(Boolean).map((line) => line.text).join('\n');
  const education = findDegree(sections.education || lines);

  const found = {
    academic_year: findAcademicYear(textOf([...sections.top, ...(sections.education || [])]), education, now),
    course_or_department: education && shorten(describeCourse(education), 200),
    technical_skills: findSkills(sections.skills, textOf(lines)),
    previous_projects: unique(splitEntries(sections.projects || []).map(describeProject).filter(Boolean)).slice(0, 15),
    research_interests: splitList(sections.interests || [], 8).slice(0, 30),
    previous_research_experience: findResearch(sections, isLinkedIn),
  };
  return Object.fromEntries(Object.entries(found).filter(([, value]) => (Array.isArray(value) ? value.length : value)));
}

module.exports = { parseResume };
