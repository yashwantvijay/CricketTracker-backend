import { sendData, sendPage } from '../../http/responses.js';

export function createDrillController(service) {
  return {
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
    create: async (request, response) =>
      sendData(
        response,
        await service.create(request.auth.userId, request.validated.body),
        201,
      ),
    delete: async (request, response) =>
      sendData(
        response,
        await service.delete(request.auth.userId, request.validated.params.id),
      ),
  };
}
