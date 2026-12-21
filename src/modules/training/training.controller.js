import { sendData, sendPage } from '../../http/responses.js';

export function createTrainingController(service) {
  return {
    list: async (request, response) =>
      sendPage(response, await service.list(request.validated.query)),
    get: async (request, response) =>
      sendData(response, await service.get(request.validated.params.id)),
    start: async (request, response) =>
      sendData(
        response,
        await service.start(request.auth.userId, request.validated.params.id),
        201,
      ),
    current: async (request, response) =>
      sendData(response, await service.current(request.auth.userId)),
    progress: async (request, response) =>
      sendData(
        response,
        await service.updateProgress(
          request.auth.userId,
          request.validated.params.exerciseId,
          request.validated.body,
        ),
      ),
  };
}
