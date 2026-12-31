import { MOCK_OPPORTUNITIES } from '../mocks/opportunitiesMocks.js';

/**
 * Reusable service adapter for Opportunities (Conferences, Open Projects, Funding).
 *
 * Currently NO backend API endpoint exists for these three categories.
 * Replace this body with real fetch calls once backend endpoints are published.
 */
export async function loadOpportunities({ category, track, q, sort = 'deadline' } = {}) {
  await new Promise((resolve) => window.setTimeout(resolve, 220));

  const catNorm = (category || '').trim().toLowerCase();
  const trackNorm = (track || '').trim().toUpperCase();
  const qNorm = (q || '').trim().toLowerCase();

  let items = MOCK_OPPORTUNITIES.filter((item) => {
    if (catNorm && catNorm !== 'all' && item.category !== catNorm) return false;
    if (trackNorm && trackNorm !== 'ALL' && item.track !== trackNorm && item.track !== 'ALL') {
      return false;
    }
    if (qNorm) {
      const haystack = [
        item.title,
        item.organiser,
        item.description,
        item.eligibility,
        item.format,
        ...(item.tags || []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(qNorm)) return false;
    }
    return true;
  });

  items = items.slice().sort((a, b) => {
    if (sort === 'title-asc') return a.title.localeCompare(b.title);
    if (sort === 'title-desc') return b.title.localeCompare(a.title);
    return (a.deadlineOrder ?? 999) - (b.deadlineOrder ?? 999);
  });

  return { items, source: 'mock' };
}
