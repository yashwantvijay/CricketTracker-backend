import { sendData } from '../../http/responses.js';

export function createProfileController(service) {
  return {
    get: async (request, response) =>
      sendData(response, await service.get(request.auth.userId)),
    update: async (request, response) =>
      sendData(
        response,
        await service.update(request.auth.userId, request.validated.body),
      ),
  };
}
