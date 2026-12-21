import { HttpError } from '../http/errors.js';

export function validate(schema, property = 'body') {
  return (request, _response, next) => {
    const result = schema.safeParse(request[property]);
    if (!result.success) {
      const details = result.error.issues.map(issue => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      return next(
        new HttpError(400, 'VALIDATION_ERROR', 'Invalid request', details),
      );
    }
    request.validated = {
      ...(request.validated || {}),
      [property]: result.data,
    };
    return next();
  };
}
