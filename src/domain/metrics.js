export function roundPercent(numerator, denominator) {
  if (!denominator) return null;
  return Math.round((numerator / denominator) * 1000) / 10;
}

export function bowlingTotalsFromDeliveries(deliveries = []) {
  const totalBalls = deliveries.length;
  const onTargetBalls = deliveries.filter(
    ball => ball.targetResult === 'ON_TARGET',
  ).length;
  const goodBalls = deliveries.filter(ball => ball.quality === 'GOOD').length;
  const looseBalls = deliveries.filter(ball => ball.quality === 'LOOSE').length;
  const badBalls = deliveries.filter(ball => ball.quality === 'BAD').length;
  return {
    totalBalls,
    onTargetBalls,
    goodBalls,
    looseBalls,
    badBalls,
    accuracy: roundPercent(onTargetBalls, totalBalls),
    looseBallPercent: roundPercent(looseBalls, totalBalls),
    badBallPercent: roundPercent(badBalls, totalBalls),
  };
}

export function battingMetrics(drill) {
  const shotsPlayed =
    (drill.goodShots || 0) + (drill.looseShots || 0) + (drill.badShots || 0);
  return {
    shotsPlayed,
    goodShotPercent: roundPercent(drill.goodShots || 0, shotsPlayed),
  };
}

export function fieldingMetrics(drill) {
  return {
    successPercent: roundPercent(drill.successes || 0, drill.attempts || 0),
  };
}

export function drillMetrics(drill) {
  if (drill.category === 'BOWLING') {
    if (drill.bowlingMode === 'BALL_BY_BALL')
      return bowlingTotalsFromDeliveries(drill.deliveries);
    return {
      totalBalls: drill.totalBalls ?? 0,
      onTargetBalls: drill.onTargetBalls ?? 0,
      goodBalls: drill.goodBalls ?? 0,
      looseBalls: drill.looseBalls ?? 0,
      badBalls: drill.badBalls ?? 0,
      accuracy: roundPercent(drill.onTargetBalls || 0, drill.totalBalls || 0),
      looseBallPercent: roundPercent(
        drill.looseBalls || 0,
        drill.totalBalls || 0,
      ),
      badBallPercent: roundPercent(drill.badBalls || 0, drill.totalBalls || 0),
    };
  }
  if (drill.category === 'BATTING')
    return { ...drill, ...battingMetrics(drill) };
  return { ...drill, ...fieldingMetrics(drill) };
}
