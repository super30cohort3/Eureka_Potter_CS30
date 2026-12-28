const ApiError = require('../utils/ApiError');

// Checks req[source] against a zod schema and puts the cleaned value on req.valid.
function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source] ?? {});
    if (!result.success) {
      const detail = result.error.issues
        .map((issue) => (issue.path.length ? `${issue.path.join('.')}: ${issue.message}` : issue.message))
        .join('; ');
      return next(new ApiError(400, 'validation_error', detail));
    }
    req.valid = result.data;
    return next();
  };
}

module.exports = validate;
