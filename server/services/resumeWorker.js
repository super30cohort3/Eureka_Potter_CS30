// Runs in a worker thread (see resumeText.js). Posts { lines } or { error } once.
const { parentPort, workerData } = require('node:worker_threads');

const MAX_PAGES = 10;
const MAX_LINES = 2000;
const MAX_LINE_LENGTH = 2000;
const MAX_DOCUMENT_XML_BYTES = 20 * 1024 * 1024;

// Some LaTeX fonts do not say which character a glyph is, so ligatures, dashes and bullets arrive as
// control characters. These are their positions in LaTeX's own encodings.
const LATEX = {
  '\x0b': 'ff', '\x0c': 'fi', '\x0d': 'fl', '\x0e': 'ffi', '\x0f': 'ffl',
  '\x15': '–', '\x16': '—', '\x1b': 'ff', '\x1c': 'fi', '\x1d': 'fl', '\x1e': 'ffi', '\x1f': 'ffl', '\x88': '•',
};
const LIGATURES = { 'ﬀ': 'ff', 'ﬁ': 'fi', 'ﬂ': 'fl', 'ﬃ': 'ffi', 'ﬄ': 'ffl' };
const readable = (text) =>
  text
    .replace(/[ﬀ-ﬄ]/g, (character) => LIGATURES[character])
    // Postgres cannot store the leftovers either.
    .replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g, (character) => LATEX[character] || '')
    .replace(/\u00a0/g, ' ')
    .trim()
    .slice(0, MAX_LINE_LENGTH);

// PDF text arrives in small pieces. Pieces on the same row form one line, kept in the file's own
// order so that a sidebar (as in LinkedIn's export) is read on its own, not mixed into the main column.
// A wide gap, as before a right-aligned date, becomes three spaces.
function toLines(items) {
  const lines = [];
  let line = null;
  for (const item of items) {
    if (typeof item.str !== 'string') continue;
    const [, , , , x, y] = item.transform;
    const height = item.height || line?.height || 10;
    const sameRow = line && Math.abs(line.y - y) < height * 0.5 && x >= line.end - height;
    if (item.str.trim()) {
      if (sameRow) {
        const gap = x - line.end;
        const space = gap > height * 1.5 ? '   ' : gap > height * 0.15 ? ' ' : '';
        line.text += (/\s$/.test(line.text) && space.length < 2 ? '' : space) + item.str;
        line.end = x + item.width;
      } else {
        line = { text: item.str, x, y, height, end: x + item.width };
        lines.push(line);
      }
    } else if (sameRow && item.str) {
      line.text += item.width > height * 1.5 ? '   ' : ' ';
    }
  }
  return lines.map(({ text, x, end }) => ({ text, x: Math.round(x), end: Math.round(end) }));
}

async function readPdf(bytes) {
  const { getDocumentProxy } = await import('unpdf');
  const pdf = await getDocumentProxy(bytes);
  const lines = [];
  for (let number = 1; number <= Math.min(pdf.numPages, MAX_PAGES); number += 1) {
    const page = await pdf.getPage(number);
    lines.push(...toLines((await page.getTextContent()).items));
  }
  return lines;
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

function readDocx(bytes) {
  const { strFromU8, unzipSync } = require('fflate');
  const name = 'word/document.xml';
  const files = unzipSync(bytes, {
    // The size limit stops a small file from unpacking into gigabytes.
    filter: (file) => file.name === name && file.originalSize <= MAX_DOCUMENT_XML_BYTES,
  });
  if (!files[name]) throw new Error('Not a Word document');
  const xml = strFromU8(files[name]);
  const lines = [];
  for (const paragraph of xml.split('</w:p>')) {
    // Word stores list bullets as a setting, not as text.
    const bullet = /<w:numPr>|<w:pStyle w:val="List/.test(paragraph) ? '• ' : '';
    const text = paragraph
      .replace(/<w:(instrText|delText)\b[^>]*>[^<]*<\/w:\1>/g, '')
      .replace(/<w:tab\/>|<w:tab [^>]*\/>(?=<\/w:r>|<w:t)/g, '   ')
      .replace(/<w:br\b[^>]*\/?>/g, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (match, code) => {
        if (code[0] !== '#') return ENTITIES[code] ?? match;
        const point = code[1].toLowerCase() === 'x' ? Number.parseInt(code.slice(2), 16) : Number(code.slice(1));
        return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : '';
      });
    for (const part of text.split('\n')) if (part.trim()) lines.push({ text: bullet + part.trim(), x: 0, end: 0 });
  }
  return lines;
}

async function main() {
  try {
    const lines = workerData.kind === 'pdf' ? await readPdf(workerData.bytes) : readDocx(workerData.bytes);
    const cleaned = lines.slice(0, MAX_LINES).map((line) => ({ ...line, text: readable(line.text) }));
    parentPort.postMessage({ lines: cleaned.filter((line) => line.text) });
  } catch (error) {
    parentPort.postMessage({ error: error?.name === 'PasswordException' ? 'protected' : 'unreadable' });
  }
}

main();
