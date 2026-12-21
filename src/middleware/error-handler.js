import { HttpError } from '../http/errors.js';

export function notFoundHandler(_request, _response, next) {
  next(new HttpError(404, 'ROUTE_NOT_FOUND', 'Route not found'));
}

export function errorHandler(error, request, response, _next) {
  let status = error.status || 500;
  let code = error.code || 'INTERNAL_ERROR';
  let message = error.message || 'Unexpected server error';
  let details = error.details || [];

  if (error?.code === 'P2002') {
    status = 409;
    code = 'CONFLICT';
    message = 'A record with those values already exists';
    details = [];
  } else if (error?.code === 'P2025') {
    status = 404;
    code = 'NOT_FOUND';
    message = 'Resource not found';
    details = [];
  } else if (error?.code === 'P2003') {
    status = 400;
    code = 'INVALID_REFERENCE';
    message = 'A referenced record is invalid';
    details = [];
  } else if (error?.code === 'P2034') {
    status = 409;
    code = 'RETRYABLE_CONFLICT';
    message = 'A concurrent update conflicted; retry the request';
    details = [];
  }

  if (status >= 500 && !(error instanceof HttpError)) {
    request.log?.error({ err: error, requestId: request.id }, 'request failed');
    code = 'INTERNAL_ERROR';
    details = [];
    if (process.env.NODE_ENV === 'production')
      message = 'Internal server error';
  }
  return response
    .status(status)
    .json({ success: false, error: { code, message, details } });
}
