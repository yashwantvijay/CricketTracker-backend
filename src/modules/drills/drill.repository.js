import { notFound } from '../../http/errors.js';

export class DrillRepository {
  constructor(prisma) {
    this.prisma = prisma;
  }
  async list(userId, query) {
    const where = {
      OR: [{ isSystem: true }, { ownerId: userId }],
      ...(query.category ? { category: query.category } : {}),
      ...(query.difficulty ? { difficulty: query.difficulty } : {}),
      ...(query.search
        ? { name: { contains: query.search, mode: 'insensitive' } }
        : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.drillDefinition.findMany({
        where,
        orderBy: [{ isSystem: 'desc' }, { name: 'asc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.drillDefinition.count({ where }),
    ]);
    return { items, page: query.page, pageSize: query.pageSize, total };
  }
  async get(userId, id) {
    const definition = await this.prisma.drillDefinition.findFirst({
      where: { id, OR: [{ isSystem: true }, { ownerId: userId }] },
    });
    if (!definition) throw notFound('Drill definition not found');
    return definition;
  }
  create(ownerId, input) {
    return this.prisma.drillDefinition.create({
      data: { ...input, ownerId, isSystem: false },
    });
  }
  async deleteCustom(ownerId, id) {
    const result = await this.prisma.drillDefinition.deleteMany({
      where: { id, ownerId, isSystem: false },
    });
    if (!result.count) throw notFound('Custom drill definition not found');
    return { deleted: true };
  }
}
