'use strict';

const ApiError = require('../utils/ApiError');
const { removeUploadedFile } = require('./upload');

/**
 * Validates `req.body`, `req.query`, or `req.params` using a Zod schema.
 * Writes validated query results to `req.validatedQuery` (Express 5 safe — does
 * not mutate the read-only `req.query` getter).
 */
function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      if (req.uploadedImageUrl) {
        removeUploadedFile(req.uploadedImageUrl);
        req.uploadedImageUrl = null;
      }
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || source,
        message: issue.message
      }));
      return next(
        new ApiError(400, details[0]?.message || 'Validation failed', details, 'VALIDATION_ERROR')
      );
    }

    if (source === 'query') {
      req.validatedQuery = result.data;
    } else {
      req[source] = result.data;
    }
    return next();
  };
}

module.exports = { validate };
