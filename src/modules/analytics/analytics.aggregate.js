import {
  battingMetrics,
  bowlingTotalsFromDeliveries,
  roundPercent,
} from '../../domain/metrics.js';

const isDateBetween = (date, from, to) =>
  (!from || date >= from) && (!to || date <= to);
const asDate = value =>
  value instanceof Date
    ? value.toISOString().slice(0, 10)
    : String(value).slice(0, 10);
const uniqueSessions = sessions => [
  ...new Map(
    sessions.filter(s => s.status === 'COMPLETED').map(s => [s.id, s]),
  ).values(),
];

function inScopeDrills(session, category, drillDefinitionId) {
  return (session.drills || []).filter(
    drill =>
      (!category || drill.category === category) &&
      (!drillDefinitionId || drill.drillDefinitionId === drillDefinitionId),
  );
}

export function categoryAggregate(drills, category) {
  const selected = drills.filter(drill => drill.category === category);
  if (category === 'BOWLING') {
    const totals = selected.reduce(
      (sum, drill) => {
        const values =
          drill.bowlingMode === 'BALL_BY_BALL'
            ? bowlingTotalsFromDeliveries(drill.deliveries)
            : drill;
        sum.attempts += values.totalBalls || 0;
        sum.onTarget += values.onTargetBalls || 0;
        sum.good += values.goodBalls || 0;
        sum.loose += values.looseBalls || 0;
        sum.bad += values.badBalls || 0;
        return sum;
      },
      { attempts: 0, onTarget: 0, good: 0, loose: 0, bad: 0 },
    );
    return {
      ...totals,
      accuracy: roundPercent(totals.onTarget, totals.attempts),
      loosePercent: roundPercent(totals.loose, totals.attempts),
      badPercent: roundPercent(totals.bad, totals.attempts),
    };
  }
  if (category === 'BATTING') {
    const totals = selected.reduce(
      (sum, drill) => {
        sum.ballsFaced += drill.ballsFaced || 0;
        sum.goodShots += drill.goodShots || 0;
        sum.looseShots += drill.looseShots || 0;
        sum.badShots += drill.badShots || 0;
        sum.noShotBalls += drill.noShotBalls || 0;
        sum.dismissals += drill.dismissals || 0;
        return sum;
      },
      {
        ballsFaced: 0,
        goodShots: 0,
        looseShots: 0,
        badShots: 0,
        noShotBalls: 0,
        dismissals: 0,
      },
    );
    return { ...totals, ...battingMetrics(totals) };
  }
  const totals = selected.reduce(
    (sum, drill) => {
      sum.attempts += drill.attempts || 0;
      sum.successes += drill.successes || 0;
      sum.failures += drill.failures || 0;
      return sum;
    },
    { attempts: 0, successes: 0, failures: 0 },
  );
  return {
    ...totals,
    successPercent: roundPercent(totals.successes, totals.attempts),
  };
}

function weekKey(dateString) {
  const date = new Date(`${dateString}T00:00:00.000Z`);
  const day = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - day);
  return date.toISOString().slice(0, 10);
}

function groupKey(date, groupBy) {
  if (groupBy === 'month') return date.slice(0, 7);
  if (groupBy === 'week') return weekKey(date);
  return date;
}

function buildTrend(sessions, { category, drillDefinitionId, groupBy }) {
  const buckets = new Map();
  for (const session of sessions) {
    const date = asDate(session.practiceDate);
    const key = groupKey(date, groupBy);
    const bucket = buckets.get(key) || { key, sessions: new Map(), drills: [] };
    bucket.sessions.set(session.id, session);
    bucket.drills.push(...inScopeDrills(session, category, drillDefinitionId));
    buckets.set(key, bucket);
  }
  return [...buckets.values()]
    .sort((a, b) => a.key.localeCompare(b.key))
    .map(bucket => {
      const duration = [...bucket.sessions.values()].reduce(
        (sum, session) => sum + (session.durationMinutes || 0),
        0,
      );
      const base = {
        period: bucket.key,
        sessions: bucket.sessions.size,
        totalDrills: bucket.drills.length,
        practiceMinutes: duration,
      };
      if (category)
        return { ...base, ...categoryAggregate(bucket.drills, category) };
      return {
        ...base,
        bowling: categoryAggregate(bucket.drills, 'BOWLING'),
        batting: categoryAggregate(bucket.drills, 'BATTING'),
        fielding: categoryAggregate(bucket.drills, 'FIELDING'),
      };
    });
}

export function aggregateAnalytics(inputSessions, options = {}) {
  const {
    from,
    to,
    previousFrom,
    previousTo,
    groupBy = 'week',
    category,
    drillDefinitionId,
  } = options;
  const sessions = uniqueSessions(inputSessions);
  const needsMatchingDrill = Boolean(category || drillDefinitionId);
  const currentSessions = sessions.filter(
    session =>
      isDateBetween(asDate(session.practiceDate), from, to) &&
      (!needsMatchingDrill ||
        inScopeDrills(session, category, drillDefinitionId).length > 0),
  );
  const previousSessions = sessions.filter(
    session =>
      isDateBetween(asDate(session.practiceDate), previousFrom, previousTo) &&
      (!needsMatchingDrill ||
        inScopeDrills(session, category, drillDefinitionId).length > 0),
  );
  const currentDrills = currentSessions.flatMap(session =>
    inScopeDrills(session, category, drillDefinitionId),
  );
  const previousDrills = previousSessions.flatMap(session =>
    inScopeDrills(session, category, drillDefinitionId),
  );
  const practiceMinutes = list =>
    list.reduce((sum, session) => sum + (session.durationMinutes || 0), 0);
  const totals = {
    sessions: currentSessions.length,
    totalDrills: currentDrills.length,
    practiceMinutes: practiceMinutes(currentSessions),
  };
  const previousTotals = {
    sessions: previousSessions.length,
    totalDrills: previousDrills.length,
    practiceMinutes: practiceMinutes(previousSessions),
  };

  if (category) {
    const metrics = categoryAggregate(currentDrills, category);
    const previous = categoryAggregate(previousDrills, category);
    const rateField = {
      BOWLING: 'accuracy',
      BATTING: 'goodShotPercent',
      FIELDING: 'successPercent',
    }[category];
    return {
      ...totals,
      ...metrics,
      ...(category === 'BOWLING'
        ? { previousAccuracy: previous[rateField] }
        : { previousPercent: previous[rateField] }),
      previousPeriod: { ...previousTotals, ...previous },
      trend: buildTrend(currentSessions, {
        category,
        drillDefinitionId,
        groupBy,
      }),
      hasData: metrics.attempts
        ? true
        : category === 'BATTING'
        ? metrics.ballsFaced > 0
        : false,
    };
  }

  const bowling = categoryAggregate(currentDrills, 'BOWLING');
  const batting = categoryAggregate(currentDrills, 'BATTING');
  const fielding = categoryAggregate(currentDrills, 'FIELDING');
  const previousBowling = categoryAggregate(previousDrills, 'BOWLING');
  const previousBatting = categoryAggregate(previousDrills, 'BATTING');
  const previousFielding = categoryAggregate(previousDrills, 'FIELDING');
  bowling.previousAccuracy = previousBowling.accuracy;
  batting.previousPercent = previousBatting.goodShotPercent;
  fielding.previousPercent = previousFielding.successPercent;
  bowling.trend = buildTrend(currentSessions, {
    category: 'BOWLING',
    drillDefinitionId,
    groupBy,
  });
  batting.trend = buildTrend(currentSessions, {
    category: 'BATTING',
    drillDefinitionId,
    groupBy,
  });
  fielding.trend = buildTrend(currentSessions, {
    category: 'FIELDING',
    drillDefinitionId,
    groupBy,
  });
  return {
    totals,
    previousPeriod: {
      totals: previousTotals,
      bowling: previousBowling,
      batting: previousBatting,
      fielding: previousFielding,
    },
    bowling,
    batting,
    fielding,
    trend: buildTrend(currentSessions, { drillDefinitionId, groupBy }),
    hasData: totals.sessions > 0,
  };
}
