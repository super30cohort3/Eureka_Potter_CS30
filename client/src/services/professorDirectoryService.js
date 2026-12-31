import { getProfessorById, listProfessors } from './professorApi.js';
import { MOCK_PROFESSORS, filterMockProfessors } from '../mocks/professorsMocks.js';

/**
 * Reusable service adapter for the Professor Directory.
 *
 * - 'live' calls GET /api/professors via professorApi.js
 * - 'mock' uses clearly labelled temporary mock data from src/mocks/professorsMocks.js
 *
 * Never silently replaces a failed 'live' request with mock data.
 */
export async function loadProfessorsDirectory(filters = {}, { mode = 'live', signal } = {}) {
  if (mode === 'live') {
    const res = await listProfessors(
      {
        track: filters.track || undefined,
        institution: filters.institution || undefined,
        q: filters.q || undefined,
        page: filters.page || 1,
        limit: filters.limit || 50,
      },
      signal
    );

    // Optional client-side research area refinement on returned records
    let rows = res.data;
    if (filters.area && filters.area.trim()) {
      const term = filters.area.trim().toLowerCase();
      rows = rows.filter((p) =>
        (p.research_areas || []).some((a) => a.toLowerCase().includes(term))
      );
    }

    return {
      data: rows,
      page: res.page,
      limit: res.limit,
      total: filters.area ? rows.length : res.total,
      source: 'live',
    };
  }

  await new Promise((resolve) => window.setTimeout(resolve, 260));
  const mockRes = filterMockProfessors(filters);
  return { ...mockRes, source: 'mock' };
}

export async function loadProfessorDetail(id, { mode = 'live', signal } = {}) {
  if (mode === 'live') {
    return getProfessorById(id, signal);
  }
  const found = MOCK_PROFESSORS.find((p) => p.id === id);
  if (!found) {
    throw new Error('Mock professor record not found.');
  }
  return found;
}
