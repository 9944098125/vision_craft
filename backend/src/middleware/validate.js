import { HTTP_STATUS } from '../constants/httpStatus.js';
import { RESPONSE_MESSAGES } from '../constants/messages.js';
import { ApiError } from '../utils/apiError.js';

/**
 * Validates req.body, req.query, and req.params against Zod schemas.
 */
export function validate(schemas = {}) {
  return (req, _res, next) => {
    const errors = [];

    for (const target of ['params', 'query', 'body']) {
      if (!schemas[target]) continue;

      const result = schemas[target].safeParse(req[target]);
      if (!result.success) {
        for (const issue of result.error.issues) {
          errors.push({
            location: target,
            field: issue.path.join('.'),
            message: issue.message,
          });
        }
      } else if (target === 'body') {
        req.body = result.data;
      } else {
        req.validated = { ...req.validated, [target]: result.data };
      }
    }

    if (errors.length > 0) {
      return next(
        new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, RESPONSE_MESSAGES.VALIDATION_ERROR, errors)
      );
    }

    return next();
  };
}
