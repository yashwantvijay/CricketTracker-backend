import { analyticsQuerySchema } from './analytics.schemas.js';
import { aggregateAnalytics } from './analytics.aggregate.js';
import { HttpError } from '../../http/errors.js';

const iso = date => date.toISOString().slice(0, 10);
const addDays = (value, count) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return iso(date);
};

export function resolveAnalyticsPeriod(query, now = new Date()) {
  const parsed = analyticsQuerySchema.parse(query);
  const to = parsed.to || iso(now);
  const from = parsed.from || addDays(to, -29);
  if (from > to) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid analytics date range', [
      { path: 'from', message: 'from must be on or before to' },
    ]);
  }
  const length =
    Math.floor(
      (Date.parse(`${to}T00:00:00.000Z`) -
        Date.parse(`${from}T00:00:00.000Z`)) /
        86400000,
    ) + 1;
  const previousTo = addDays(from, -1);
  const previousFrom = addDays(previousTo, -(length - 1));
  const groupBy =
    parsed.groupBy || (length <= 31 ? 'day' : length <= 120 ? 'week' : 'month');
  return { ...parsed, from, to, previousFrom, previousTo, groupBy };
}

export class AnalyticsService {
  constructor({ repository, clock = () => new Date() }) {
    this.repository = repository;
    this.clock = clock;
  }

  async get(userId, category, query) {
    const period = resolveAnalyticsPeriod(query, this.clock());
    const sessions = await this.repository.findCompletedSessions(
      userId,
      period.previousFrom,
      period.to,
    );
    return aggregateAnalytics(sessions, {
      ...period,
      category,
      drillDefinitionId: period.drillDefinitionId,
    });
  }
}
