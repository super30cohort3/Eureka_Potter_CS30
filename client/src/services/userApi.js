import { API_BASE_URL, ApiError, apiRequest, getStoredToken } from './api.js';

export const RESUME_MAX_BYTES = 5 * 1024 * 1024; // 5 MB limit per docs/backend_api.md
export const RESUME_ALLOWED_EXTENSIONS = ['.pdf', '.docx'];
export const RESUME_ALLOWED_MIME_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

const RESUME_ERROR_MESSAGES = {
  resume_missing: 'No resume file was received. Please select a PDF or DOCX file and try again.',
  resume_unsupported_type: 'Unsupported file type. Please upload a PDF (.pdf) or Word (.docx) file.',
  resume_unreadable: 'This file appears corrupted or unreadable. Please try another PDF or DOCX resume.',
  resume_no_text: 'No selectable text was found in this resume. Scanned or photographed PDFs are not supported yet.',
  resume_busy: 'The resume parser is busy right now. Please wait a moment and try again.',
  body_too_large: 'This file is too large. Please upload a resume that is 5 MB or smaller.',
  rate_limited: 'You have reached the resume upload limit (10 per 15 minutes). Please try again shortly.',
  unauthorized: 'Your session has expired. Please sign in again to upload a resume.',
};

export function validateResumeFile(file) {
  if (!file) {
    return 'Please select a PDF or DOCX file.';
  }
  const lowerName = String(file.name || '').toLowerCase();
  const hasAllowedExt = RESUME_ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  const hasAllowedMime = !file.type || RESUME_ALLOWED_MIME_TYPES.includes(file.type);
  if (!hasAllowedExt && !hasAllowedMime) {
    return 'Unsupported file type. Please choose a PDF (.pdf) or Word (.docx) file.';
  }
  if (!hasAllowedExt) {
    return 'Unsupported file type. Only .pdf and .docx files are supported.';
  }
  if (file.size === 0) {
    return 'The selected file is empty. Please choose a valid resume.';
  }
  if (file.size > RESUME_MAX_BYTES) {
    return 'File is too large. Please upload a resume that is 5 MB or smaller.';
  }
  return null;
}

/**
 * POST /api/users/me/resume
 *
 * Sends the raw File directly as the request body (NOT FormData, NOT JSON),
 * matching the exact contract in docs/backend_api.md (PR #8).
 * Does NOT save the profile — returns { profile, missing } for user review.
 */
export async function uploadResumeForAutofill(file, signal) {
  const token = getStoredToken();
  if (!token) {
    throw new ApiError('Your session has expired. Please sign in again.', {
      status: 401,
      code: 'unauthorized',
    });
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}/api/users/me/resume`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/octet-stream',
      },
      body: file,
      signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new ApiError(
      `Unable to reach the backend at ${API_BASE_URL}. Please check that the server is running and try again.`,
      { status: 0, code: 'network_error' }
    );
  }

  const contentType = response.headers.get('content-type') || '';
  const payload = contentType.includes('application/json')
    ? await response.json().catch(() => null)
    : null;

  if (!response.ok) {
    const code = payload?.code || (response.status === 401 ? 'unauthorized' : 'resume_error');
    const message =
      RESUME_ERROR_MESSAGES[code] ||
      (typeof payload?.detail === 'string' && payload.detail.trim()) ||
      `Could not extract profile details from this resume (status ${response.status}).`;
    throw new ApiError(message, { status: response.status, code, detail: payload?.detail });
  }

  const data = payload?.data;
  if (!data || typeof data !== 'object' || !data.profile || typeof data.profile !== 'object') {
    throw new ApiError(
      'The server returned an empty or incomplete extraction response. Please try another file.',
      { status: response.status, code: 'empty_extraction' }
    );
  }

  return {
    profile: data.profile,
    missing: Array.isArray(data.missing) ? data.missing : [],
  };
}

export async function getMyProfile(signal) {
  const res = await apiRequest('/api/users/me', { method: 'GET', signal });
  return res.data;
}

export async function updateMyProfile(changes) {
  const res = await apiRequest('/api/users/me', {
    method: 'PATCH',
    body: changes,
  });
  return res.data;
}

export const PROFILE_COMPLETION_FIELDS = [
  'academic_year',
  'course_or_department',
  'technical_skills',
  'previous_projects',
  'research_interests',
  'previous_research_experience',
  'target_goal',
  'target_goal_details',
  'available_time',
];

export function hasProfileData(user) {
  if (!user) return false;
  return PROFILE_COMPLETION_FIELDS.some((field) => {
    const val = user[field];
    if (Array.isArray(val)) return val.length > 0;
    return typeof val === 'string' && val.trim().length > 0;
  });
}

export function getProfileCompletionPercent(user) {
  if (!user) return 0;
  const filled = PROFILE_COMPLETION_FIELDS.filter((field) => {
    const val = user[field];
    if (Array.isArray(val)) return val.length > 0;
    return typeof val === 'string' && val.trim().length > 0;
  }).length;
  return Math.round((filled / PROFILE_COMPLETION_FIELDS.length) * 100);
}
