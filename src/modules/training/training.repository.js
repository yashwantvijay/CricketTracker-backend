import { notFound } from '../../http/errors.js';
import { calculateTrainingProgress } from './training.progress.js';

const planInclude = {
  days: {
    orderBy: { dayNumber: 'asc' },
    include: { exercises: { orderBy: { order: 'asc' } } },
  },
};
const flattenExercises = plan =>
  plan.days.flatMap(day =>
    day.exercises.map(exercise => ({
      id: exercise.id,
      dayNumber: day.dayNumber,
      dayTitle: day.title,
      order: exercise.order,
      name: exercise.name,
      description: exercise.description,
      durationMinutes: exercise.durationMinutes,
      category: exercise.category,
    })),
  );
const planView = plan => ({
  id: plan.id,
  code: plan.code,
  title: plan.title,
  level: plan.level,
  durationWeeks: plan.durationWeeks,
  sessionsPerWeek: plan.sessionsPerWeek,
  focus: plan.focus,
  exercises: flattenExercises(plan),
});

export class TrainingRepository {
  constructor(prisma) {
    this.prisma = prisma;
  }

  async list(query) {
    const where = {
      isPublished: true,
      ...(query.level ? { level: query.level } : {}),
    };
    const [plans, total] = await this.prisma.$transaction([
      this.prisma.trainingPlan.findMany({
        where,
        include: planInclude,
        orderBy: [{ level: 'asc' }, { title: 'asc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.trainingPlan.count({ where }),
    ]);
    return {
      items: plans.map(planView),
      page: query.page,
      pageSize: query.pageSize,
      total,
    };
  }

  async getPlan(id) {
    const plan = await this.prisma.trainingPlan.findFirst({
      where: { id, isPublished: true },
      include: planInclude,
    });
    if (!plan) throw notFound('Training plan not found');
    return planView(plan);
  }

  async start(userId, planId) {
    return this.prisma.$transaction(
      async transaction => {
        const plan = await transaction.trainingPlan.findFirst({
          where: { id: planId, isPublished: true },
          select: { id: true },
        });
        if (!plan) throw notFound('Training plan not found');
        await transaction.planEnrollment.updateMany({
          where: { userId, status: 'ACTIVE' },
          data: { status: 'ABANDONED' },
        });
        const enrollment = await transaction.planEnrollment.create({
          data: { userId, planId },
        });
        return enrollment.id;
      },
      { isolationLevel: 'Serializable' },
    );
  }

  async current(userId) {
    const enrollment = await this.prisma.planEnrollment.findFirst({
      where: { userId, status: 'ACTIVE' },
      orderBy: { startedAt: 'desc' },
      include: { plan: { include: planInclude }, progress: true },
    });
    if (!enrollment) return null;
    const exercises = flattenExercises(enrollment.plan);
    const completedExercises = enrollment.progress
      .filter(progress => progress.completedAt)
      .map(progress => progress.exerciseId);
    return {
      id: enrollment.id,
      enrollmentId: enrollment.id,
      planId: enrollment.planId,
      status: enrollment.status,
      startedAt: enrollment.startedAt,
      completedAt: enrollment.completedAt,
      completedExercises,
      progress: calculateTrainingProgress(
        exercises.map(exercise => exercise.id),
        completedExercises,
      ),
      plan: { ...planView(enrollment.plan), exercises },
    };
  }

  async currentByEnrollment(userId, enrollmentId) {
    const enrollment = await this.prisma.planEnrollment.findFirst({
      where: { id: enrollmentId, userId },
      include: { plan: { include: planInclude }, progress: true },
    });
    if (!enrollment) throw notFound('Plan enrollment not found');
    const exercises = flattenExercises(enrollment.plan);
    const completedExercises = enrollment.progress
      .filter(progress => progress.completedAt)
      .map(progress => progress.exerciseId);
    return {
      id: enrollment.id,
      enrollmentId: enrollment.id,
      planId: enrollment.planId,
      status: enrollment.status,
      startedAt: enrollment.startedAt,
      completedAt: enrollment.completedAt,
      completedExercises,
      progress: calculateTrainingProgress(
        exercises.map(exercise => exercise.id),
        completedExercises,
      ),
      plan: { ...planView(enrollment.plan), exercises },
    };
  }

  async setProgress({ userId, enrollmentId, exerciseId, completed }) {
    return this.prisma.$transaction(
      async transaction => {
        const enrollment = await transaction.planEnrollment.findFirst({
          where: { id: enrollmentId, userId, status: 'ACTIVE' },
          include: {
            plan: {
              include: {
                days: { include: { exercises: { select: { id: true } } } },
              },
            },
          },
        });
        if (!enrollment) throw notFound('Active plan enrollment not found');
        const allExerciseIds = enrollment.plan.days.flatMap(day =>
          day.exercises.map(exercise => exercise.id),
        );
        if (!allExerciseIds.includes(exerciseId))
          throw notFound('Exercise is not part of this enrollment');
        await transaction.exerciseProgress.upsert({
          where: { enrollmentId_exerciseId: { enrollmentId, exerciseId } },
          create: {
            enrollmentId,
            exerciseId,
            completedAt: completed ? new Date() : null,
          },
          update: { completedAt: completed ? new Date() : null },
        });
        const completedCount = await transaction.exerciseProgress.count({
          where: { enrollmentId, completedAt: { not: null } },
        });
        if (
          allExerciseIds.length > 0 &&
          completedCount === allExerciseIds.length
        ) {
          await transaction.planEnrollment.update({
            where: { id: enrollmentId },
            data: { status: 'COMPLETED', completedAt: new Date() },
          });
        }
        return { completedCount, total: allExerciseIds.length };
      },
      { isolationLevel: 'Serializable' },
    );
  }
}

export { planView };
