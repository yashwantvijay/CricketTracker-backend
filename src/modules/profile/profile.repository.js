export class ProfileRepository {
  constructor(prisma) {
    this.prisma = prisma;
  }
  findForUser(userId) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      include: { profile: true },
    });
  }
  updateForUser(userId, data) {
    return this.prisma.playerProfile
      .upsert({
        where: { userId },
        create: { userId, displayName: data.displayName || 'Player', ...data },
        update: data,
        include: { user: true },
      })
      .then(profile => ({ ...profile.user, profile }));
  }
}
