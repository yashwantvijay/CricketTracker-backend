import jwt from 'jsonwebtoken';
import { unauthorized } from '../http/errors.js';

export function requireAuth(config) {
  return (request, _response, next) => {
    const header = request.get('authorization');
    const match = /^Bearer\s+(.+)$/i.exec(header || '');
    if (!match) return next(unauthorized());
    try {
      const claims = jwt.verify(match[1], config.accessTokenSecret, {
        algorithms: ['HS256'],
        issuer: config.jwtIssuer,
        audience: config.jwtAudience,
      });
      if (claims.type !== 'access' || typeof claims.sub !== 'string')
        return next(unauthorized('Invalid access token'));
      request.auth = { userId: claims.sub };
      return next();
    } catch {
      return next(unauthorized('Access token is invalid or expired'));
    }
  };
}
