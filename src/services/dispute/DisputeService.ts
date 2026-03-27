import { DisputeStatus, PrismaClient, TransactionStatus } from "@prisma/client";

export class DisputeService {
  constructor(private readonly prisma: PrismaClient) {}

  async create(input: {
    transactionId: string;
    userId: string;
    reason: string;
    description?: string;
  }) {
    const tx = await this.prisma.transaction.findUnique({
      where: { id: input.transactionId },
    });
    if (!tx) throw new NotFoundError("Transaction introuvable.");
    if (tx.userId !== input.userId)
      throw new ForbiddenError("Cette transaction ne vous appartient pas.");

    const existing = await this.prisma.dispute.findFirst({
      where: {
        transactionId: input.transactionId,
        status: { in: [DisputeStatus.OPEN, DisputeStatus.INVESTIGATING] },
      },
    });
    if (existing)
      throw new ConflictError("Un signalement est déjà en cours pour cette transaction.");

    const dispute = await this.prisma.dispute.create({
      data: {
        transactionId: input.transactionId,
        userId: input.userId,
        reason: input.reason,
        description: input.description,
      },
    });

    await this.prisma.user.update({
      where: { id: input.userId },
      data: {
        accountFrozen: true,
        frozenAt: new Date(),
        frozenReason: `Signalement de fraude — transaction ${input.transactionId}`,
      },
    });

    return dispute;
  }

  async findPage(params: {
    skip: number;
    take: number;
    status?: DisputeStatus;
    userId?: string;
  }) {
    const where: Record<string, unknown> = {};
    if (params.status) where.status = params.status;
    if (params.userId) where.userId = params.userId;

    const [items, total] = await Promise.all([
      this.prisma.dispute.findMany({
        where,
        skip: params.skip,
        take: params.take,
        orderBy: { createdAt: "desc" },
        include: {
          transaction: {
            select: {
              id: true,
              amount: true,
              devise: true,
              typeTransaction: true,
              status: true,
              riskScore: true,
              timestamp: true,
              ipAddress: true,
              deviceFingerprint: true,
            },
          },
          user: { select: { id: true, name: true, email: true, phoneNumber: true, typeCompte: true } },
        },
      }),
      this.prisma.dispute.count({ where }),
    ]);

    return { items, total };
  }

  async findById(id: string) {
    const dispute = await this.prisma.dispute.findUnique({
      where: { id },
      include: {
        transaction: {
          include: { user: { select: { name: true, email: true, phoneNumber: true } } },
        },
        user: { select: { id: true, name: true, email: true, phoneNumber: true, typeCompte: true, accountFrozen: true } },
      },
    });
    if (!dispute) throw new NotFoundError("Signalement introuvable.");
    return dispute;
  }

  async updateStatus(
    id: string,
    input: { status: DisputeStatus; resolution?: string; resolvedBy?: string },
  ) {
    const dispute = await this.prisma.dispute.findUnique({ where: { id } });
    if (!dispute) throw new NotFoundError("Signalement introuvable.");

    const validTransitions: Record<string, DisputeStatus[]> = {
      OPEN: [DisputeStatus.INVESTIGATING, DisputeStatus.REJECTED],
      INVESTIGATING: [DisputeStatus.CONFIRMED, DisputeStatus.REJECTED],
      CONFIRMED: [DisputeStatus.RESOLVED],
      REJECTED: [],
      RESOLVED: [],
    };

    const allowed = validTransitions[dispute.status] ?? [];
    if (!allowed.includes(input.status)) {
      throw new BadRequestError(
        `Transition invalide : ${dispute.status} → ${input.status}. Transitions possibles : ${allowed.join(", ") || "aucune"}.`,
      );
    }

    const updated = await this.prisma.dispute.update({
      where: { id },
      data: {
        status: input.status,
        resolution: input.resolution,
        resolvedBy: input.resolvedBy,
      },
    });

    if (input.status === DisputeStatus.CONFIRMED) {
      await this.prisma.transaction.update({
        where: { id: dispute.transactionId },
        data: { status: TransactionStatus.FRAUD_CONFIRMED },
      });
    }

    if (
      input.status === DisputeStatus.REJECTED ||
      input.status === DisputeStatus.RESOLVED
    ) {
      const otherOpenDisputes = await this.prisma.dispute.count({
        where: {
          userId: dispute.userId,
          id: { not: id },
          status: { in: [DisputeStatus.OPEN, DisputeStatus.INVESTIGATING] },
        },
      });
      if (otherOpenDisputes === 0) {
        await this.prisma.user.update({
          where: { id: dispute.userId },
          data: { accountFrozen: false, frozenAt: null, frozenReason: null },
        });
      }
    }

    return updated;
  }

  async getStats() {
    const rows = await this.prisma.dispute.groupBy({
      by: ["status"],
      _count: { id: true },
    });
    const counts: Record<string, number> = {};
    for (const s of Object.values(DisputeStatus)) counts[s] = 0;
    for (const r of rows) counts[r.status] = r._count.id;
    return {
      total: Object.values(counts).reduce((a, b) => a + b, 0),
      byStatus: counts,
    };
  }
}

export class NotFoundError extends Error {
  readonly statusCode = 404;
  constructor(message: string) { super(message); this.name = "NotFoundError"; }
}
export class ForbiddenError extends Error {
  readonly statusCode = 403;
  constructor(message: string) { super(message); this.name = "ForbiddenError"; }
}
export class ConflictError extends Error {
  readonly statusCode = 409;
  constructor(message: string) { super(message); this.name = "ConflictError"; }
}
export class BadRequestError extends Error {
  readonly statusCode = 400;
  constructor(message: string) { super(message); this.name = "BadRequestError"; }
}
