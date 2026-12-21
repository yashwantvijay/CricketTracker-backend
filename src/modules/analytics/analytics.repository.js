export class AnalyticsRepository {
  constructor(prisma) {
    this.prisma = prisma;
  }
  findCompletedSessions(userId, from, to) {
    return this.prisma.practiceSession.findMany({
      where: {
        userId,
        status: 'COMPLETED',
        practiceDate: {
          gte: new Date(`${from}T00:00:00.000Z`),
          lte: new Date(`${to}T00:00:00.000Z`),
        },
      },
      select: {
        id: true,
        practiceDate: true,
        durationMinutes: true,
        status: true,
        drills: {
          select: {
            id: true,
            category: true,
            drillDefinitionId: true,
            bowlingMode: true,
            totalBalls: true,
            onTargetBalls: true,
            goodBalls: true,
            looseBalls: true,
            badBalls: true,
            ballsFaced: true,
            goodShots: true,
            looseShots: true,
            badShots: true,
            noShotBalls: true,
            dismissals: true,
            attempts: true,
            successes: true,
            failures: true,
            deliveries: {
              select: {
                deliveryNumber: true,
                targetResult: true,
                quality: true,
              },
            },
          },
        },
      },
      orderBy: { practiceDate: 'asc' },
    });
  }
}
