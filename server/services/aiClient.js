const { aiInternalKey, aiServiceUrl, aiTimeoutMs } = require('../config/env');
const ApiError = require('../utils/ApiError');

// Statuses that the AI service uses for its own errors (services/errors.py).
const PASS_THROUGH_STATUSES = new Set([429, 502, 503, 504]);

async function callAi(path, body) {
  let response;
  let payload;
  try {
    response = await fetch(`${aiServiceUrl}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(aiInternalKey && { 'X-Internal-Key': aiInternalKey }),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(aiTimeoutMs),
    });
    payload = await response.json();
  } catch (error) {
    if (error.name === 'TimeoutError') {
      throw new ApiError(504, 'ai_timeout', 'The AI service took too long to respond.');
    }
    if (!response) {
      throw new ApiError(503, 'ai_unreachable', 'The AI service is not running or cannot be reached.');
    }
    // The body was not JSON; the checks below handle it.
  }

  if (response.ok && payload !== undefined) return payload;

  if (PASS_THROUGH_STATUSES.has(response.status) && payload?.code && typeof payload.detail === 'string') {
    throw new ApiError(response.status, payload.code, payload.detail);
  }
  if (response.status === 404) {
    throw new ApiError(501, 'ai_feature_unavailable', 'The AI service does not support this feature yet.');
  }
  // Anything else is a mismatch between the two services, not the user's mistake.
  console.error(`AI service ${path} returned ${response.status}:`, JSON.stringify(payload)?.slice(0, 500));
  throw new ApiError(502, 'ai_bad_response', 'The AI service returned an unexpected response.');
}

module.exports = callAi;
