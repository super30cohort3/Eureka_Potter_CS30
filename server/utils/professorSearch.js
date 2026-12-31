// Shared keyword search rules for professor retrieval (RAG).
// Both the PostgreSQL repository and the mock fixture repository use these
// weights so mock tests behave like the real database search.

const STOPWORDS = new Set([
  'a', 'about', 'advice', 'an', 'and', 'any', 'are', 'at', 'be', 'begin', 'best', 'by',
  'can', 'career', 'choose', 'college', 'could', 'detail', 'details', 'do', 'does',
  'faculty', 'find', 'focus', 'focuses', 'focusing', 'for', 'from', 'get', 'give',
  'good', 'guide', 'guidance', 'has', 'have', 'help', 'how', 'i', 'in', 'info',
  'information', 'institute', 'interest', 'interests', 'into', 'is', 'it', 'job', 'jobs',
  'know', 'learn', 'list', 'looking', 'make', 'me', 'more', 'my', 'need', 'of', 'on',
  'or', 'paper', 'papers', 'pick', 'please', 'professor', 'professors', 'publish', 'read',
  'recommend', 'research', 'researcher', 'researchers', 'should', 'show', 'specialize',
  'specializes', 'specializing', 'start', 'study', 'suggest', 'tell', 'that', 'the',
  'their', 'thesis', 'this', 'to', 'topic', 'topics', 'top', 'university', 'universities',
  'want', 'what', 'where', 'which', 'who', 'with', 'work', 'working', 'works', 'write',
  'you', 'your',
]);

// Query word -> search terms. Exact equivalents and common country adjectives only.
const TERM_ALIASES = {
  ai: ['artificial intelligence'],
  ml: ['machine learning'],
  dl: ['deep learning'],
  cv: ['computer vision'],
  nlp: ['natural language processing'],
  hci: ['human computer interaction'],
  iot: ['internet of things'],
  healthcare: ['healthcare', 'health care', 'health'],
  canadian: ['canada'],
  indian: ['india'],
  american: ['usa', 'united states'],
  british: ['uk', 'united kingdom'],
};

const MAX_SEARCH_TERMS = 12;

// Field name, weight and whether the column is JSONB text.
const FIELD_WEIGHTS = [
  { field: 'full_name', weight: 6, json: false },
  { field: 'research_areas', weight: 5, json: true },
  { field: 'research_domains', weight: 5, json: true },
  { field: 'projects', weight: 4, json: true },
  { field: 'opening_summary', weight: 3, json: false },
  { field: 'lab_name', weight: 3, json: false },
  { field: 'tracks', weight: 3, json: true },
  { field: 'department_raw', weight: 2, json: false },
  { field: 'institution', weight: 2, json: false },
  { field: 'institution_short', weight: 2, json: false },
  { field: 'country', weight: 3, json: false },
];

const MIN_TERM_LENGTH = 2;

function extractSearchTerms(message) {
  const words = String(message || '')
    .toLowerCase()
    .split(/[^a-z0-9+#]+/)
    .filter((word) => word.length >= MIN_TERM_LENGTH && !STOPWORDS.has(word));

  const terms = [];
  const seen = new Set();
  const add = (term) => {
    if (terms.length >= MAX_SEARCH_TERMS || seen.has(term)) return;
    seen.add(term);
    terms.push(term);
  };

  for (const word of words) {
    if (TERM_ALIASES[word]) {
      for (const alias of TERM_ALIASES[word]) add(alias);
    } else {
      add(word);
    }
  }
  return terms;
}

function escapeLike(text) {
  return String(text).replace(/[\\%_]/g, '\\$&');
}

function fieldText(row, field, json) {
  const value = row[field];
  if (value === null || value === undefined) return '';
  if (json) return typeof value === 'string' ? value : JSON.stringify(value);
  return String(value);
}

function scoreRow(row, terms) {
  let score = 0;
  for (const term of terms) {
    const needle = term.toLowerCase();
    for (const { field, weight, json } of FIELD_WEIGHTS) {
      if (fieldText(row, field, json).toLowerCase().includes(needle)) score += weight;
    }
  }
  return score;
}

function cleanText(value, maxLength) {
  if (typeof value !== 'string') return null;
  const cleaned = value.trim();
  return cleaned ? cleaned.slice(0, maxLength) : null;
}

function toTextList(value, maxItems, maxLength) {
  let items = value;
  if (typeof items === 'string') {
    try {
      items = JSON.parse(items);
    } catch {
      items = [];
    }
  }
  if (!Array.isArray(items)) return [];
  const out = [];
  for (const item of items) {
    if (out.length >= maxItems) break;
    let text = '';
    if (typeof item === 'string') text = item;
    else if (item && typeof item === 'object') {
      text = item.title || item.name || item.description || '';
    }
    text = String(text).trim().slice(0, maxLength);
    if (text) out.push(text);
  }
  return out;
}

// Bounded context sent to the AI service. Email is never included.
function mapRowToContext(row) {
  const name = cleanText(row.full_name, 300);
  if (!name) return null;
  return {
    name,
    institution: cleanText(row.institution, 300),
    department: cleanText(row.department_raw, 300),
    country: cleanText(row.country, 100),
    research_areas: toTextList(row.research_areas, 5, 300),
    research_domains: toTextList(row.research_domains, 5, 300),
    tracks: toTextList(row.tracks, 10, 100),
    lab_name: cleanText(row.lab_name, 300),
    projects: toTextList(row.projects, 5, 300),
    opening_summary: cleanText(row.opening_summary, 1000),
    profile_url: cleanText(row.profile_url, 500),
    accepting_students: typeof row.accepting_students === 'boolean' ? row.accepting_students : null,
  };
}

module.exports = {
  FIELD_WEIGHTS,
  MAX_SEARCH_TERMS,
  escapeLike,
  extractSearchTerms,
  mapRowToContext,
  scoreRow,
  toTextList,
};
