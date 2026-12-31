// Turns an uploaded resume (PDF or Word .docx) into lines of text.
//
// Files come from strangers, so the reading happens in a worker thread: a broken or hostile file can
// run out of time or memory there without freezing or crashing the API. Nothing is written to disk.
const path = require('node:path');
const { Worker } = require('node:worker_threads');
const ApiError = require('../utils/ApiError');

const TIMEOUT_MS = 20_000;
const MAX_CONCURRENT = 2;
// A small PDF can unpack into gigabytes, outside the heap that resourceLimits covers.
const MAX_MEMORY_GROWTH = 200 * 1024 * 1024;
let running = 0;

const ERRORS = {
  protected: [422, 'resume_unreadable', 'This PDF is password-protected. Remove the password and try again.'],
  no_text: [422, 'resume_no_text', 'No text was found. A scanned or photographed resume cannot be read, so export it as a PDF instead.'],
  unreadable: [422, 'resume_unreadable', 'This file could not be read. Export your resume again as a PDF or .docx.'],
};

function fileKind(buffer) {
  if (buffer.subarray(0, 1024).includes('%PDF-')) return 'pdf';
  if (buffer.subarray(0, 4).equals(Buffer.from('PK\x03\x04', 'latin1'))) return 'docx';
  return null;
}

function runWorker(kind, buffer) {
  return new Promise((resolve) => {
    const worker = new Worker(path.join(__dirname, 'resumeWorker.js'), {
      workerData: { kind, bytes: new Uint8Array(buffer) },
      resourceLimits: { maxOldGenerationSizeMb: 160 },
      stdout: true,
      stderr: true,
    });
    const finish = (result) => {
      clearTimeout(timer);
      clearInterval(memoryCheck);
      worker.terminate();
      resolve(result);
    };
    const timer = setTimeout(() => finish({ error: 'unreadable' }), TIMEOUT_MS);
    const memoryLimit = process.memoryUsage.rss() + MAX_MEMORY_GROWTH;
    const memoryCheck = setInterval(() => {
      if (process.memoryUsage.rss() > memoryLimit) finish({ error: 'unreadable' });
    }, 20);
    worker.once('message', finish);
    worker.once('error', () => finish({ error: 'unreadable' }));
    worker.once('exit', () => finish({ error: 'unreadable' }));
  });
}

// Returns [{ text, x, end }]: where each line starts and ends across the page (0 for Word files).
async function readResume(buffer) {
  if (!Buffer.isBuffer(buffer) || !buffer.length) {
    throw new ApiError(400, 'resume_missing', 'Send the resume file as the request body.');
  }
  const kind = fileKind(buffer);
  if (!kind) {
    throw new ApiError(415, 'resume_unsupported_type', 'Upload a PDF or a Word .docx file.');
  }
  if (running >= MAX_CONCURRENT) {
    throw new ApiError(503, 'resume_busy', 'Other resumes are being read right now. Try again in a few seconds.');
  }
  running += 1;
  try {
    const { lines, error } = await runWorker(kind, buffer);
    if (error) throw new ApiError(...ERRORS[error]);
    if (lines.reduce((total, line) => total + line.text.length, 0) < 40) throw new ApiError(...ERRORS.no_text);
    return lines;
  } finally {
    running -= 1;
  }
}

module.exports = { readResume };
