/**
 * Configurable thresholds for Smart Matching strength labels.
 *
 * IMPORTANT: The backend API (POST /api/ai/match) returns a single overall
 * matching score (0–100) and one textual explanation per professor.
 * Do NOT add per-criterion percentage breakdowns here.
 */
export const MATCH_STRENGTH_THRESHOLDS = {
  strongMin: 80, // >= 80%  -> Strong Match
  goodMin: 60,   // 60–79%  -> Good Match
  // < 60%       -> Partial Match
};

export const MATCH_STRENGTH_META = {
  strong: {
    key: 'strong',
    label: 'Strong Match',
    tone: 'mint',
    color: '#2B7A4B',
    trackColor: 'rgba(43, 122, 75, 0.16)',
  },
  good: {
    key: 'good',
    label: 'Good Match',
    tone: 'aqua',
    color: '#1E6B8A',
    trackColor: 'rgba(30, 107, 138, 0.16)',
  },
  partial: {
    key: 'partial',
    label: 'Partial Match',
    tone: 'peach',
    color: '#A55E22',
    trackColor: 'rgba(165, 94, 34, 0.16)',
  },
};

export function getMatchStrength(rawScore, thresholds = MATCH_STRENGTH_THRESHOLDS) {
  const score = clampScore(rawScore);
  if (score >= thresholds.strongMin) return MATCH_STRENGTH_META.strong;
  if (score >= thresholds.goodMin) return MATCH_STRENGTH_META.good;
  return MATCH_STRENGTH_META.partial;
}

export function clampScore(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(100, Math.round(num)));
}

export const RESEARCH_TRACK_OPTIONS = [
  { value: '', label: 'All tracks' },
  { value: 'AI_ML', label: 'AI / ML' },
  { value: 'CSE', label: 'CSE' },
  { value: 'ECE_EE', label: 'ECE / EE' },
];

export const DEFAULT_INSTITUTION_SUGGESTIONS = ['NITT', 'IITM', 'IISc', 'IIITH', 'IITB'];

/**
 * Controls whether Smart Matching uses temporary approved mock data by default.
 * Set VITE_USE_MOCK_MATCHING=false in client/.env to force live API mode.
 */
export function getDefaultMatchingMode() {
  const envFlag = String(import.meta.env.VITE_USE_MOCK_MATCHING ?? '').trim().toLowerCase();
  if (envFlag === 'false') return 'live';
  if (envFlag === 'true') return 'mock';
  return import.meta.env.DEV ? 'mock' : 'live';
}
