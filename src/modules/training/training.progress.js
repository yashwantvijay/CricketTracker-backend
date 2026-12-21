export function calculateTrainingProgress(exerciseIds, completedIds) {
  const completedSet = new Set(completedIds);
  const completed = exerciseIds.filter(id => completedSet.has(id)).length;
  const total = exerciseIds.length;
  return {
    completed,
    total,
    percent: total ? Math.round((completed / total) * 1000) / 10 : 0,
  };
}
