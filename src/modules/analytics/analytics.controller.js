import { sendData } from '../../http/responses.js';

export function createAnalyticsController(service) {
  const report = category => async (request, response) =>
    sendData(
      response,
      await service.get(request.auth.userId, category, request.validated.query),
    );
  return {
    overview: report(undefined),
    bowling: report('BOWLING'),
    batting: report('BATTING'),
    fielding: report('FIELDING'),
  };
}
