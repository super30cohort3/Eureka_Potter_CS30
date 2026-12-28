import { getProfessorMatches } from './aiApi.js';
import { fetchMockProfessorMatches } from '../mocks/matchingMocks.js';

/**
 * Clean adapter between SmartMatching UI and data source.
 *
 * - 'live' mode calls the real Express endpoint POST /api/ai/match via aiApi.js
 *   (Bearer token attached automatically by api.js).
 * - 'mock' mode uses the backend-approved temporary mock dataset in
 *   src/mocks/matchingMocks.js so the UI can be developed & tested locally
 *   without a running backend.
 *
 * Never silently falls back from 'live' to 'mock' on failure.
 */
export async function loadProfessorMatches(filters = {}, { mode = 'mock', signal } = {}) {
  if (mode === 'live') {
    const items = await getProfessorMatches(filters, signal);
    const sorted = items.slice().sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
    return { items: sorted, source: 'live' };
  }

  const items = await fetchMockProfessorMatches(filters, signal);
  return { items, source: 'mock' };
}
