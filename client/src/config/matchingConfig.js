/**
 * Configurable thresholds for Smart Matching relevance labels.
 *
 * The backend API (POST /api/ai/match) returns the overall score (0–100),
 * a relevance band (`match_strength`: high, moderate or low) and one textual
 * explanation per professor. Do NOT add per-criterion percentage breakdowns here.
 */
export const MATCH_STRENGTH_THRESHOLDS = {
  highMin: 70,     // >= 70%  -> High relevance (GREEN)
  moderateMin: 40, // 40–69%  -> Moderate relevance (YELLOW)
  // < 40%          -> Low relevance (GREY)
};

export const MATCH_STRENGTH_META = {
  high: {
    key: 'high',
    label: 'High relevance',
    tone: 'mint',
    color: '#2B7A4B', // GREEN
    trackColor: 'rgba(43, 122, 75, 0.16)',
  },
  moderate: {
    key: 'moderate',
    label: 'Moderate relevance',
    tone: 'lemon',
    color: '#B7791F', // YELLOW
    trackColor: 'rgba(183, 121, 31, 0.16)',
  },
  low: {
    key: 'low',
    label: 'Low relevance',
    tone: 'neutral',
    color: '#6B7280', // GREY
    trackColor: 'rgba(107, 114, 128, 0.16)',
  },
};

export function getMatchStrength(rawScore, thresholds = MATCH_STRENGTH_THRESHOLDS) {
  const score = clampScore(rawScore);
  if (score >= thresholds.highMin) return MATCH_STRENGTH_META.high;
  if (score >= thresholds.moderateMin) return MATCH_STRENGTH_META.moderate;
  return MATCH_STRENGTH_META.low;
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
