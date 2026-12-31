const { z } = require('zod');
const professors = require('../models/professorModel');
const { AI_PROFILE_FIELDS } = require('../models/userModel');
const { professorRetrievalLimit } = require('../config/env');
const ApiError = require('../utils/ApiError');
const { toTextList } = require('../utils/professorSearch');
const { callAi } = require('./aiClient');
const { getProfessorRepository } = require('./professorRepository');

// The most professors that POST /ai/match accepts in one request.
const MAX_CANDIDATES = 500;
// It rejects the whole request if one professor has more, or longer, projects or domains than this.
const MAX_CONTEXT_ITEMS = 50;
const MAX_CONTEXT_ITEM_LENGTH = 1000;

const matchResults = z.array(
  z.object({
    professor_id: z.string(),
    score: z.number().min(0).max(100),
    match_strength: z.enum(['high', 'moderate', 'low']).optional(),
    reason: z.string(),
  })
);

function buildAiProfile(user) {
  const profile = Object.fromEntries(AI_PROFILE_FIELDS.map((field) => [field, user[field]]));
  const hasInformation = Object.values(profile).some((value) => (Array.isArray(value) ? value.length : value));
  if (!hasInformation) {
    throw new ApiError(400, 'profile_incomplete', 'Fill in at least one profile field first.');
  }
  return profile;
}

// Retrieve a small bounded set of relevant professors, then send the message,
// history and context to the AI service. Retrieval errors do not break chat:
// the model can still answer general research questions.
async function chat({ message, history = [] }, repository = getProfessorRepository()) {
  let professorContext = [];
  try {
    professorContext = await repository.retrieve(message, { limit: professorRetrievalLimit });
  } catch (error) {
    console.error('Professor retrieval failed; answering without professor records:', error.message);
  }
  return callAi('/ai/chat', { message, history, professors: professorContext });
}

// The database does the filtering, the AI service ranks everyone who is left, and
// limit is applied last so the best matches are never cut off before ranking.
async function matchProfessors(user, { limit, ...filters }) {
  const profile = buildAiProfile(user);
  const rows = await professors.findForMatching(filters, MAX_CANDIDATES);
  if (!rows.length) return [];

  const context = (value) => toTextList(value, MAX_CONTEXT_ITEMS, MAX_CONTEXT_ITEM_LENGTH);
  const candidates = rows.map(({ research_domains, projects, ...professor }) => professor);
  const professorsToRank = rows.map((row) => ({
    ...row,
    research_domains: context(row.research_domains),
    projects: context(row.projects),
  }));
  const response = matchResults.safeParse(await callAi('/ai/match', { profile, professors: professorsToRank }));
  if (!response.success) {
    console.error('AI service /ai/match returned an unexpected format:', response.error.message);
    throw new ApiError(502, 'ai_bad_response', 'The AI service returned an unexpected response.');
  }

  // Taking each professor out of the map drops ids the AI invented or repeated.
  const remaining = new Map(candidates.map((professor) => [professor.id, professor]));
  return response.data
    .sort((a, b) => b.score - a.score)
    .flatMap((result) => {
      const professor = remaining.get(result.professor_id);
      return remaining.delete(result.professor_id) ? [{ ...result, professor }] : [];
    })
    .slice(0, limit);
}

module.exports = { chat, matchProfessors };
