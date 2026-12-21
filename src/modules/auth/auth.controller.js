import { sendData } from '../../http/responses.js';
import { notConfigured } from '../../http/errors.js';

export function createAuthController({
  service,
  forgotPasswordProvider = 'none',
}) {
  return {
    register: async (request, response) =>
      sendData(response, await service.register(request.validated.body), 201),
    login: async (request, response) =>
      sendData(response, await service.login(request.validated.body)),
    refresh: async (request, response) =>
      sendData(
        response,
        await service.refresh(request.validated.body.refreshToken),
      ),
    logout: async (request, response) =>
      sendData(
        response,
        await service.logout(
          request.auth.userId,
          request.validated.body.refreshToken,
        ),
      ),
    logoutAll: async (request, response) =>
      sendData(response, await service.logoutAll(request.auth.userId)),
    current: async (request, response) =>
      sendData(response, await service.currentUser(request.auth.userId)),
    forgotPassword: async (_request, _response, next) => {
      if (forgotPasswordProvider === 'none')
        return next(
          notConfigured(
            'Password recovery is not configured. No email has been sent.',
          ),
        );
      return next(
        notConfigured(
          'The configured password recovery provider has no delivery implementation.',
        ),
      );
    },
  };
}
