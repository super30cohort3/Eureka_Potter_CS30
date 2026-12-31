const path = require('path');

// Same order as the AI service: the root .env first, then server/.env fills gaps.
require('dotenv').config({
  path: [path.resolve(__dirname, '../../.env'), path.resolve(__dirname, '../.env')],
  quiet: true,
});

const MIN_SECRET_LENGTH = 32;
const MAX_RETRIEVAL_LIMIT = 8;

function required(name) {
  const value = (process.env[name] || '').trim();
  if (!value) throw new Error(`${name} is not configured. Copy .env.example to .env and set it.`);
  return value;
}

function positiveInt(name, fallback) {
  const value = Number.parseInt(process.env[name], 10);
  return value > 0 ? value : fallback;
}

function readBoolean(name) {
  const value = (process.env[name] || '').trim().toLowerCase();
  return ['1', 'true', 'yes', 'require'].includes(value);
}

const jwtSecret = required('JWT_SECRET');
if (jwtSecret.length < MIN_SECRET_LENGTH) {
  throw new Error(`JWT_SECRET must be at least ${MIN_SECRET_LENGTH} characters long.`);
}

const databaseUrl = required('DATABASE_URL');
const databaseSsl = readBoolean('DATABASE_SSL');
// Application database: users and auth. Never the read-only professor database.
const separateProfessorUrl = (process.env.PROFESSOR_DATABASE_URL || '').trim();
const professorDatabaseUrl = separateProfessorUrl || databaseUrl;
// Without a separate professor URL, the app database settings apply to both.
const professorDatabaseSsl = !separateProfessorUrl
  ? databaseSsl
  : (process.env.PROFESSOR_DATABASE_SSL || '').trim()
    ? readBoolean('PROFESSOR_DATABASE_SSL')
    : databaseSsl;

module.exports = {
  port: positiveInt('PORT', 5000),
  databaseUrl,
  databaseSsl,
  professorDatabaseUrl,
  professorDatabaseSsl,
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  // Number of proxies in front of the server (0 locally, usually 1 when hosted).
  // Rate limits need this to see the real client address.
  trustProxy: positiveInt('TRUST_PROXY', 0),
  aiServiceUrl: (process.env.AI_SERVICE_URL || 'http://localhost:8000').replace(/\/+$/, ''),
  aiInternalKey: (process.env.AI_INTERNAL_KEY || '').trim(),
  aiTimeoutMs: positiveInt('AI_SERVICE_TIMEOUT_SECONDS', 90) * 1000,
  authRateLimit: positiveInt('AUTH_RATE_LIMIT', 20),
  aiRateLimit: positiveInt('AI_RATE_LIMIT', 20),
  resumeRateLimit: positiveInt('RESUME_RATE_LIMIT', 10),
  // RAG professor retrieval: "postgres" (default) or "mock" (fixture file).
  professorRetrievalSource: (process.env.PROFESSOR_RETRIEVAL_SOURCE || 'postgres').trim().toLowerCase(),
  professorRetrievalLimit: Math.min(positiveInt('PROFESSOR_RETRIEVAL_LIMIT', 5), MAX_RETRIEVAL_LIMIT),
  mockProfessorsPath: (process.env.MOCK_PROFESSORS_PATH || '').trim(),
};
