export class AuthRepository {
  constructor(prisma) {
    this.prisma = prisma;
  }

  findUserByEmail(email) {
    return this.prisma.user.findUnique({
      where: { email },
      include: { profile: true },
    });
  }

  findUserById(id) {
    return this.prisma.user.findUnique({
      where: { id },
      include: { profile: true },
    });
  }

  createUser({ email, passwordHash, displayName }) {
    return this.prisma.user.create({
      data: { email, passwordHash, profile: { create: { displayName } } },
      include: { profile: true },
    });
  }

  createRefreshToken(data) {
    return this.prisma.refreshToken.create({ data });
  }

  async rotateRefreshToken({ tokenHash, nextToken, now }) {
    try {
      return await this.prisma.$transaction(
        async transaction => {
          const current = await transaction.refreshToken.findUnique({
            where: { tokenHash },
          });
          if (!current) return { status: 'INVALID' };
          if (current.revokedAt) {
            await transaction.refreshToken.updateMany({
              where: { familyId: current.familyId, revokedAt: null },
              data: { revokedAt: now },
            });
            return { status: 'REUSED' };
          }
          if (current.expiresAt <= now) {
            await transaction.refreshToken.update({
              where: { id: current.id },
              data: { revokedAt: now },
            });
            return { status: 'EXPIRED' };
          }
          const claimed = await transaction.refreshToken.updateMany({
            where: { id: current.id, revokedAt: null },
            data: { revokedAt: now },
          });
          if (claimed.count !== 1) {
            await transaction.refreshToken.updateMany({
              where: { familyId: current.familyId, revokedAt: null },
              data: { revokedAt: now },
            });
            return { status: 'REUSED' };
          }
          const replacement = await transaction.refreshToken.create({
            data: {
              ...nextToken,
              userId: current.userId,
              familyId: current.familyId,
            },
          });
          await transaction.refreshToken.update({
            where: { id: current.id },
            data: { replacedById: replacement.id },
          });
          return { status: 'ROTATED', userId: current.userId };
        },
        { isolationLevel: 'Serializable' },
      );
    } catch (error) {
      if (error.code !== 'P2034') throw error;
      const current = await this.prisma.refreshToken.findUnique({
        where: { tokenHash },
      });
      if (!current) return { status: 'INVALID' };
      await this.prisma.refreshToken.updateMany({
        where: { familyId: current.familyId, revokedAt: null },
        data: { revokedAt: now },
      });
      return { status: 'REUSED' };
    }
  }

  async revokeRefreshToken(tokenHash, userId, now) {
    return this.prisma.refreshToken.updateMany({
      where: { tokenHash, userId, revokedAt: null },
      data: { revokedAt: now },
    });
  }

  async revokeAllForUser(userId, now) {
    return this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: now },
    });
  }
}
