import { PrismaClient, Prisma, TransactionStatus } from "@prisma/client";

export type TransactionPageQuery = {
  skip: number;
  take: number;
  status?: TransactionStatus;
  userId?: string;
};

export class TransactionRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(data: Prisma.TransactionUncheckedCreateInput) {
    return this.prisma.transaction.create({ data });
  }

  private buildWhere(query: TransactionPageQuery): Prisma.TransactionWhereInput {
    return {
      ...(query.status ? { status: query.status } : {}),
      ...(query.userId ? { userId: query.userId } : {}),
    };
  }

  async findAll() {
    return this.prisma.transaction.findMany({
      orderBy: { timestamp: "desc" },
    });
  }

  async findPage(query: TransactionPageQuery) {
    return this.prisma.transaction.findMany({
      where: this.buildWhere(query),
      orderBy: { timestamp: "desc" },
      skip: query.skip,
      take: query.take,
      include: { user: { select: { name: true } } },
    });
  }

  async count(query: TransactionPageQuery) {
    return this.prisma.transaction.count({
      where: this.buildWhere(query),
    });
  }

  async findById(id: string) {
    return this.prisma.transaction.findUnique({
      where: { id },
      include: { user: { select: { name: true } } },
    });
  }
}
