import { listProfessors } from './professorApi.js';
import { MOCK_INSTITUTIONS } from '../mocks/institutionsMocks.js';
import { MOCK_PROFESSORS } from '../mocks/professorsMocks.js';

/**
 * Reusable service adapter for the Institutions page.
 *
 * There is currently no dedicated /api/institutions endpoint on Express.
 * - 'live' aggregates institutions directly from GET /api/professors.
 * - 'mock' returns clearly labelled placeholder institution data + mock faculty.
 */
export async function loadInstitutions({ mode = 'live', signal } = {}) {
  if (mode === 'live') {
    const res = await listProfessors({ page: 1, limit: 100 }, signal);
    const map = new Map();

    res.data.forEach((prof) => {
      const code = prof.institution_short || prof.institution || 'Other';
      const existing = map.get(code) || {
        code,
        name: prof.institution || code,
        type: 'Academic Institution',
        location: null,
        website: null,
        facultyCount: 0,
        tracks: new Set(),
        researchAreas: new Set(),
        overview: null,
        faculty: [],
      };
      existing.facultyCount += 1;
      existing.faculty.push(prof);
      (prof.tracks || []).forEach((t) => existing.tracks.add(t));
      (prof.research_areas || []).forEach((a) => existing.researchAreas.add(a));
      map.set(code, existing);
    });

    const items = [...map.values()]
      .map((item) => ({
        ...item,
        tracks: [...item.tracks],
        researchAreas: [...item.researchAreas].slice(0, 8),
      }))
      .sort((a, b) => b.facultyCount - a.facultyCount);

    return { items, source: 'live' };
  }

  await new Promise((resolve) => window.setTimeout(resolve, 260));
  const items = MOCK_INSTITUTIONS.map((inst) => ({
    ...inst,
    faculty: MOCK_PROFESSORS.filter((p) => p.institution_short === inst.code),
  }));
  return { items, source: 'mock' };
}
