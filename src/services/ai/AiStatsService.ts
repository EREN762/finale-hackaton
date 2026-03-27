import { PrismaClient, TransactionStatus } from "@prisma/client";

let lastRetrainAt: string | null = null;

export function setLastRetrainAt(date: string) {
  lastRetrainAt = date;
}

export function getLastRetrainAt(): string | null {
  return lastRetrainAt;
}

type StatusCounts = Record<string, number>;

export class AiStatsService {
  constructor(private readonly prisma: PrismaClient) {}

  async getGlobalStats() {
    const [total, byStatusRaw, avgScore, responseTimeAgg, todayCount, last24hCount] =
      await Promise.all([
        this.prisma.transaction.count(),
        this.prisma.transaction.groupBy({
          by: ["status"],
          _count: { id: true },
        }),
        this.prisma.transaction.aggregate({ _avg: { riskScore: true } }),
        this.prisma.transaction.aggregate({
          _avg: { aiResponseTimeMs: true },
          _min: { aiResponseTimeMs: true },
          _max: { aiResponseTimeMs: true },
        }),
        this.prisma.transaction.count({
          where: {
            createdAt: { gte: startOfToday() },
          },
        }),
        this.prisma.transaction.count({
          where: {
            createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
          },
        }),
      ]);

    const byStatus: StatusCounts = {};
    for (const s of Object.values(TransactionStatus)) {
      byStatus[s] = 0;
    }
    for (const row of byStatusRaw) {
      byStatus[row.status] = row._count.id;
    }

    const verifiedByUser = byStatus["VERIFIED_BY_USER"] ?? 0;
    const verify = byStatus["VERIFY"] ?? 0;
    const block = byStatus["BLOCK"] ?? 0;

    const falsePositiveDenom = verify + verifiedByUser;
    const falsePositiveRate =
      falsePositiveDenom > 0
        ? Math.round((verifiedByUser / falsePositiveDenom) * 1000) / 1000
        : 0;

    const blockRate = total > 0 ? Math.round((block / total) * 1000) / 1000 : 0;
    const verifyRate =
      total > 0 ? Math.round((verify / total) * 1000) / 1000 : 0;

    return {
      totalTransactions: total,
      byStatus,
      averageRiskScore:
        Math.round((avgScore._avg.riskScore ?? 0) * 10) / 10,
      falsePositiveRate,
      blockRate,
      verifyRate,
      todayCount,
      last24hCount,
      aiResponseTime: {
        avgMs: Math.round(responseTimeAgg._avg.aiResponseTimeMs ?? 0),
        minMs: responseTimeAgg._min.aiResponseTimeMs ?? 0,
        maxMs: responseTimeAgg._max.aiResponseTimeMs ?? 0,
      },
    };
  }

  async getTimeline(period: "hour" | "day" | "week", days: number) {
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const trunc =
      period === "hour" ? "hour" : period === "week" ? "week" : "day";

    const rows: Array<{
      bucket: Date;
      status: string;
      cnt: bigint;
      avg_score: number | null;
    }> = await this.prisma.$queryRawUnsafe(
      `SELECT date_trunc($1, "createdAt") AS bucket,
              status,
              COUNT(*)::bigint AS cnt,
              AVG("riskScore") AS avg_score
       FROM "Transaction"
       WHERE "createdAt" >= $2
       GROUP BY bucket, status
       ORDER BY bucket`,
      trunc,
      since,
    );

    const map = new Map<
      string,
      { date: string; total: number; ok: number; verify: number; block: number; verifiedByUser: number; avgRiskScore: number; _scoreSum: number; _scoreCount: number }
    >();

    for (const r of rows) {
      const key = r.bucket.toISOString();
      if (!map.has(key)) {
        map.set(key, {
          date: key,
          total: 0,
          ok: 0,
          verify: 0,
          block: 0,
          verifiedByUser: 0,
          avgRiskScore: 0,
          _scoreSum: 0,
          _scoreCount: 0,
        });
      }
      const entry = map.get(key)!;
      const count = Number(r.cnt);
      entry.total += count;

      switch (r.status) {
        case "OK":
          entry.ok += count;
          break;
        case "VERIFY":
          entry.verify += count;
          break;
        case "BLOCK":
          entry.block += count;
          break;
        case "VERIFIED_BY_USER":
          entry.verifiedByUser += count;
          break;
      }

      if (r.avg_score != null) {
        entry._scoreSum += r.avg_score * count;
        entry._scoreCount += count;
      }
    }

    const data = [...map.values()].map(
      ({ _scoreSum, _scoreCount, ...rest }) => ({
        ...rest,
        avgRiskScore:
          _scoreCount > 0 ? Math.round((_scoreSum / _scoreCount) * 10) / 10 : 0,
      }),
    );

    return { period, data };
  }

  async getScoreDistribution() {
    const rows: Array<{ bucket: number; cnt: bigint }> =
      await this.prisma.$queryRawUnsafe(
        `SELECT LEAST(FLOOR("riskScore" / 10), 9)::int AS bucket,
                COUNT(*)::bigint AS cnt
         FROM "Transaction"
         GROUP BY bucket
         ORDER BY bucket`,
      );

    const buckets = Array.from({ length: 10 }, (_, i) => ({
      min: i * 10,
      max: i === 9 ? 100 : (i + 1) * 10,
      label: i === 9 ? "91-100" : `${i * 10}-${(i + 1) * 10}`,
      count: 0,
    }));

    for (const r of rows) {
      const idx = Math.min(Number(r.bucket), 9);
      buckets[idx].count = Number(r.cnt);
    }

    return { buckets };
  }

  async getModelInfo() {
    const sinceDate = lastRetrainAt ? new Date(lastRetrainAt) : new Date(0);

    const [transactionsSinceRetrain, feedback] = await Promise.all([
      this.prisma.transaction.count({
        where: { createdAt: { gte: sinceDate } },
      }),
      this.prisma.transaction.groupBy({
        by: ["status"],
        where: {
          status: {
            in: [
              TransactionStatus.VERIFIED_BY_USER,
              TransactionStatus.BLOCK,
              TransactionStatus.VERIFY,
            ],
          },
          createdAt: { gte: sinceDate },
        },
        _count: { id: true },
      }),
    ]);

    const feedbackMap: StatusCounts = {};
    for (const r of feedback) {
      feedbackMap[r.status] = r._count.id;
    }

    return {
      status: "active" as const,
      lastRetrainAt,
      transactionsSinceRetrain,
      feedbackAvailable: {
        verifiedByUser: feedbackMap["VERIFIED_BY_USER"] ?? 0,
        blocked: feedbackMap["BLOCK"] ?? 0,
        pendingVerify: feedbackMap["VERIFY"] ?? 0,
      },
    };
  }

  async getFeedbackData() {
    const sinceDate = lastRetrainAt ? new Date(lastRetrainAt) : new Date(0);

    const transactions = await this.prisma.transaction.findMany({
      where: {
        status: {
          in: [TransactionStatus.VERIFIED_BY_USER, TransactionStatus.BLOCK],
        },
        createdAt: { gte: sinceDate },
      },
      select: {
        id: true,
        riskScore: true,
        status: true,
        amount: true,
        devise: true,
        typeTransaction: true,
        canalTransaction: true,
        transactionInternationale: true,
        nouvelAppareil: true,
        nouvelleLocalisation: true,
        nbTransactions1h: true,
        nbTransactions24h: true,
        ratioEcartMontant: true,
        typeCompte: true,
        montantMoyenClient: true,
        latitude: true,
        longitude: true,
        typeAppareil: true,
        typeReseau: true,
      },
    });

    return transactions.map((tx) => ({
      transactionId: tx.id,
      riskScore: tx.riskScore,
      aiStatus: tx.status === TransactionStatus.VERIFIED_BY_USER ? "VERIFY" : tx.status,
      userFeedback: (
        tx.status === TransactionStatus.VERIFIED_BY_USER
          ? "NOT_FRAUD"
          : "FRAUD"
      ) as "NOT_FRAUD" | "FRAUD",
      features: {
        amount: tx.amount,
        devise: tx.devise,
        typeTransaction: tx.typeTransaction,
        canalTransaction: tx.canalTransaction,
        transactionInternationale: tx.transactionInternationale,
        nouvelAppareil: tx.nouvelAppareil,
        nouvelleLocalisation: tx.nouvelleLocalisation,
        nbTransactions1h: tx.nbTransactions1h,
        nbTransactions24h: tx.nbTransactions24h,
        ratioEcartMontant: tx.ratioEcartMontant,
        typeCompte: tx.typeCompte,
        montantMoyenClient: tx.montantMoyenClient,
        latitude: tx.latitude,
        longitude: tx.longitude,
        typeAppareil: tx.typeAppareil,
        typeReseau: tx.typeReseau,
      },
    }));
  }
}

function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}
