import { apiRequest } from './api.js';

/**
 * POST /api/ai/chat
 * Request:  { message: string, history?: Array<{ role: 'user' | 'assistant', text: string }> }
 * Response: { data: { reply: string, model: string } }
 */
export async function sendChatMessage({ message, history = [] }, signal) {
  const res = await apiRequest('/api/ai/chat', {
    method: 'POST',
    body: {
      message,
      history: history.slice(-50).map((item) => ({
        role: item.role,
        text: item.text,
      })),
    },
    signal,
  });
  return res.data;
}

/**
 * POST /api/ai/roadmap
 * Request:  no body (uses saved user profile)
 * Response: { data: RoadmapResponse }
 */
export async function generateResearchRoadmap(signal) {
  const res = await apiRequest('/api/ai/roadmap', {
    method: 'POST',
    signal,
  });
  return res.data;
}

/**
 * POST /api/ai/match
 * Request:  { track?: 'CSE'|'AI_ML'|'ECE_EE', institution?: string, q?: string, limit?: number }
 * Response: { data: Array<{ professor_id: string, score: number, reason: string, professor: Professor }> }
 */
export async function getProfessorMatches({ track, institution, q, limit = 30 } = {}, signal) {
  const body = {};
  if (track) body.track = track;
  if (institution) body.institution = institution;
  if (q) body.q = q;
  if (limit) body.limit = Number(limit);

  const res = await apiRequest('/api/ai/match', {
    method: 'POST',
    body,
    signal,
  });
  return Array.isArray(res?.data) ? res.data : [];
}
