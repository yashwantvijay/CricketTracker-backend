import { sendData, sendPage } from '../../http/responses.js';

export function createSessionController(service) {
  return {
    create: async (request, response) =>
      sendData(
        response,
        await service.create(request.auth.userId, request.validated.body),
        201,
      ),
    list: async (request, response) =>
      sendPage(
        response,
        await service.list(request.auth.userId, request.validated.query),
      ),
    get: async (request, response) =>
      sendData(
        response,
        await service.get(request.auth.userId, request.validated.params.id),
      ),
    update: async (request, response) =>
      sendData(
        response,
        await service.update(
          request.auth.userId,
          request.validated.params.id,
          request.validated.body,
        ),
      ),
    complete: async (request, response) =>
      sendData(
        response,
        await service.complete(
          request.auth.userId,
          request.validated.params.id,
        ),
      ),
    delete: async (request, response) =>
      sendData(
        response,
        await service.delete(request.auth.userId, request.validated.params.id),
      ),
  };
}
