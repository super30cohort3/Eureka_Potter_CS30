const ApiError = require('../utils/ApiError');

function notFound(req, _res, next) {
  next(new ApiError(404, 'not_found', `No route for ${req.method} ${req.path}.`));
}

// Express identifies error handlers by their four arguments.
function errorHandler(error, _req, res, next) {
  if (res.headersSent) return next(error);

  if (error instanceof ApiError) {
    return res.status(error.status).json({ code: error.code, detail: error.message });
  }
  // Raised by express.json() and URL decoding.
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ code: 'invalid_json', detail: 'The request body is not valid JSON.' });
  }
  if (error.type === 'entity.too.large') {
    return res.status(413).json({ code: 'body_too_large', detail: 'The request body is too large.' });
  }
  if (error.status >= 400 && error.status < 500) {
    return res.status(error.status).json({ code: 'bad_request', detail: 'The request is not valid.' });
  }

  console.error(error);
  return res.status(500).json({ code: 'internal_error', detail: 'Something went wrong.' });
}

module.exports = { notFound, errorHandler };
