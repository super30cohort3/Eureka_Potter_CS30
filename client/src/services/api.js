const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000').replace(/\/+$/, '');
const TOKEN_STORAGE_KEY = 'eureka_auth_token';

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'network_error', detail = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.detail = detail;
  }
}

export function getStoredToken() {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token) {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Storage unavailable (e.g. private browsing restrictions)
  }
}

export function clearStoredToken() {
  setStoredToken(null);
}

const ERROR_MESSAGES = {
  invalid_credentials: 'Invalid email or password.',
  email_taken: 'An account with this email already exists.',
  unauthorized: 'Your session has expired. Please sign in again.',
  profile_incomplete: 'Add at least one profile detail (such as your department, skills, or research interests) before using this feature.',
  rate_limited: 'Too many requests. Please wait a few minutes and try again.',
  ai_quota_exceeded: 'You have reached the AI request limit (20 per 15 minutes). Please try again shortly.',
  ai_feature_unavailable: 'This AI feature is not yet enabled on the AI service.',
  ai_not_configured: 'The AI service is not configured on the server.',
  ai_unreachable: 'The AI service is currently unreachable. Please try again later.',
  ai_temporarily_unavailable: 'The AI service is temporarily unavailable. Please try again in a moment.',
  ai_timeout: 'The AI service took too long to respond. Please try again.',
  ai_bad_response: 'The AI service returned an unexpected response.',
  ai_upstream_error: 'The AI provider returned an error while processing your request.',
  ai_key_rejected: 'The server and AI service have a mismatched AI_INTERNAL_KEY configuration.',
  professor_not_found: 'Professor profile not found.',
  not_found: 'The requested resource was not found.',
  validation_error: 'Please check your input and try again.',
};

export function getFriendlyErrorMessage(error) {
  if (error instanceof ApiError) {
    if (error.detail && typeof error.detail === 'string') {
      return error.detail;
    }
    if (error.code && ERROR_MESSAGES[error.code]) {
      return ERROR_MESSAGES[error.code];
    }
    return error.message || 'Something went wrong.';
  }
  return error?.message || 'Unable to reach the server. Please verify the backend is running.';
}

let unauthorizedHandler = null;
export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}

export async function apiRequest(path, { method = 'GET', body, auth = true, signal } = {}) {
  const headers = {
    Accept: 'application/json',
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (auth) {
    const token = getStoredToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new ApiError(
      `Unable to reach the backend at ${API_BASE_URL}. Make sure the Express server is running.`,
      { status: 0, code: 'network_error' }
    );
  }

  const contentType = response.headers.get('content-type') || '';
  const payload = contentType.includes('application/json')
    ? await response.json().catch(() => null)
    : null;

  if (!response.ok) {
    const code = payload?.code || (response.status === 401 ? 'unauthorized' : 'request_failed');
    const detail = payload?.detail || null;
    const message = detail || ERROR_MESSAGES[code] || `Request failed with status ${response.status}.`;

    if (response.status === 401 && auth && typeof unauthorizedHandler === 'function') {
      unauthorizedHandler();
    }

    throw new ApiError(message, { status: response.status, code, detail });
  }

  return payload;
}

export { API_BASE_URL };
