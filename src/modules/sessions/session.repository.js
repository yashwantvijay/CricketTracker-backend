import { HttpError, notFound } from '../../http/errors.js';
import { bowlingTotalsFromDeliveries } from '../../domain/metrics.js';

const drillInclude = {
  deliveries: { orderBy: { deliveryNumber: 'asc' } },
  definition: {
    select: {
      id: true,
      name: true,
      category: true,
      difficulty: true,
      isSystem: true,
    },
  },
};
const sessionInclude = {
  drills: { include: drillInclude, orderBy: { createdAt: 'asc' } },
};

function toDrillCreate(drill) {
  const data = {
    category: drill.category,
    name: drill.name || drill.fieldingType || drill.category,
    drillDefinitionId: drill.drillDefinitionId,
  };
  if (drill.category === 'BOWLING' && drill.mode === 'SUMMARY') {
    data.bowlingMode = 'SUMMARY';
    for (const key of [
      'totalBalls',
      'onTargetBalls',
      'goodBalls',
      'looseBalls',
      'badBalls',
    ])
      data[key] = drill[key];
  } else if (drill.category === 'BOWLING') {
    data.bowlingMode = 'BALL_BY_BALL';
    const deliveries = drill.deliveries || [];
    Object.assign(data, bowlingTotalsFromDeliveries(deliveries));
    delete data.accuracy;
    delete data.looseBallPercent;
    delete data.badBallPercent;
    data.deliveries = {
      create: deliveries.map(delivery => ({
        deliveryNumber: delivery.deliveryNumber,
        targetResult: delivery.targetResult,
        quality: delivery.quality,
        notes: delivery.notes,
      })),
    };
  } else if (drill.category === 'BATTING') {
    for (const key of [
      'ballsFaced',
      'goodShots',
      'looseShots',
      'badShots',
      'noShotBalls',
      'dismissals',
    ])
      data[key] = drill[key];
  } else {
    data.fieldingType = drill.fieldingType;
    for (const key of ['attempts', 'successes', 'failures'])
      data[key] = drill[key];
  }
  return data;
}

export function serializeDrill(drill) {
  const output = {
    id: drill.id,
    category: drill.category,
    name: drill.name,
    drillDefinitionId: drill.drillDefinitionId,
    definition: drill.definition || null,
  };
  if (drill.category === 'BOWLING') {
    output.mode = drill.bowlingMode;
    if (drill.bowlingMode === 'BALL_BY_BALL') {
      output.deliveries = drill.deliveries.map(
        ({ deliveryNumber, targetResult, quality, notes }) => ({
          deliveryNumber,
          targetResult,
          quality,
          notes,
        }),
      );
      Object.assign(output, bowlingTotalsFromDeliveries(output.deliveries));
    } else {
      for (const key of [
        'totalBalls',
        'onTargetBalls',
        'goodBalls',
        'looseBalls',
        'badBalls',
      ])
        output[key] = drill[key];
    }
  } else if (drill.category === 'BATTING') {
    for (const key of [
      'ballsFaced',
      'goodShots',
      'looseShots',
      'badShots',
      'noShotBalls',
      'dismissals',
    ])
      output[key] = drill[key];
  } else {
    output.fieldingType = drill.fieldingType;
    for (const key of ['attempts', 'successes', 'failures'])
      output[key] = drill[key];
  }
  return output;
}

export function serializeSession(session) {
  return {
    id: session.id,
    date: new Date(session.practiceDate).toISOString().slice(0, 10),
    durationMinutes: session.durationMinutes,
    notes: session.notes,
    status: session.status,
    completedAt: session.completedAt,
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
    drills: (session.drills || []).map(serializeDrill),
  };
}

export class SessionRepository {
  constructor(prisma) {
    this.prisma = prisma;
  }

  findDrillDefinition(id) {
    return this.prisma.drillDefinition.findUnique({ where: { id } });
  }

  async canUseDefinition(id, userId) {
    const definition = await this.findDrillDefinition(id);
    return definition && (definition.isSystem ? !definition.ownerId : definition.ownerId === userId)
      ? definition
      : null;
  }

  create(userId, input) {
    return this.prisma.$transaction(async transaction => {
      const record = await transaction.practiceSession.create({
        data: {
          userId,
          practiceDate: new Date(`${input.date}T00:00:00.000Z`),
          durationMinutes: input.durationMinutes,
          notes: input.notes,
          status: input.status,
          completedAt: input.status === 'COMPLETED' ? new Date() : null,
          drills: { create: input.drills.map(drill => toDrillCreate(drill)) },
        },
        include: sessionInclude,
      });
      return serializeSession(record);
    });
  }

  async list(userId, query) {
    const where = {
      userId,
      ...(query.from || query.to
        ? {
            practiceDate: {
              ...(query.from
                ? { gte: new Date(`${query.from}T00:00:00.000Z`) }
                : {}),
              ...(query.to
                ? { lte: new Date(`${query.to}T00:00:00.000Z`) }
                : {}),
            },
          }
        : {}),
      ...(query.category || query.drillDefinitionId
        ? {
            drills: {
              some: {
                ...(query.category ? { category: query.category } : {}),
                ...(query.drillDefinitionId
                  ? { drillDefinitionId: query.drillDefinitionId }
                  : {}),
              },
            },
          }
        : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.practiceSession.findMany({
        where,
        include: sessionInclude,
        orderBy: [{ [query.sort]: query.order }, { id: 'asc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.practiceSession.count({ where }),
    ]);
    return {
      items: items.map(serializeSession),
      page: query.page,
      pageSize: query.pageSize,
      total,
    };
  }

  async findOwned(userId, id, transaction = this.prisma) {
    const session = await transaction.practiceSession.findFirst({
      where: { id, userId },
      include: sessionInclude,
    });
    return session ? serializeSession(session) : null;
  }

  async get(userId, id) {
    const session = await this.findOwned(userId, id);
    if (!session) throw notFound('Session not found');
    return session;
  }

  async replace(userId, id, input) {
    return this.prisma.$transaction(async transaction => {
      const current = await transaction.practiceSession.findFirst({
        where: { id, userId },
        select: { id: true },
      });
      if (!current) throw notFound('Session not found');
      await transaction.drill.deleteMany({ where: { sessionId: id } });
      const updated = await transaction.practiceSession.update({
        where: { id },
        data: {
          practiceDate: new Date(`${input.date}T00:00:00.000Z`),
          durationMinutes: input.durationMinutes,
          notes: input.notes,
          status: input.status,
          completedAt: input.status === 'COMPLETED' ? new Date() : null,
          drills: { create: input.drills.map(drill => toDrillCreate(drill)) },
        },
        include: sessionInclude,
      });
      return serializeSession(updated);
    });
  }

  async complete(userId, id, validateCompletion) {
    return this.prisma.$transaction(async transaction => {
      const current = await transaction.practiceSession.findFirst({
        where: { id, userId },
        include: sessionInclude,
      });
      if (!current) throw notFound('Session not found');
      if (current.status === 'COMPLETED') return serializeSession(current);
      const issue = validateCompletion(serializeSession(current));
      if (issue)
        throw new HttpError(
          422,
          'SESSION_VALIDATION_ERROR',
          'Session does not satisfy completion rules',
          [{ path: issue.path, message: issue.message }],
        );
      const updated = await transaction.practiceSession.update({
        where: { id },
        data: { status: 'COMPLETED', completedAt: new Date() },
        include: sessionInclude,
      });
      return serializeSession(updated);
    });
  }

  async delete(userId, id) {
    const deleted = await this.prisma.practiceSession.deleteMany({
      where: { id, userId },
    });
    if (!deleted.count) throw notFound('Session not found');
    return { deleted: true };
  }
}
