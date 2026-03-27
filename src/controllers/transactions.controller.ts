import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import {
  CanalTransaction,
  Devise,
  OtpType,
  TransactionStatus,
  TypeAppareil,
  TypeCompte,
  TypeReseau,
  TypeTransaction,
} from "@prisma/client";
import type { TransactionRepository } from "../repositories/transaction.repository";
import type { FraudDetectionService } from "../services/fraud/FraudDetectionService";
import type { OtpService } from "../services/otp/OtpService";
import { prisma } from "../config/prisma";
import { cdfToUsd, usdToCdf } from "../config/fx";
import { emitTransactionScored, emitPremiumFraudAlert, emitTransactionVerified, emitAiStatsUpdated } from "../realtime/emit";
import type { EmailService } from "../services/email/EmailService";
import { TravelService } from "../services/travel/TravelService";

const TransactionInputSchema = z.object({
  userId: z.string().min(1),
  accountType: z.nativeEnum(TypeCompte),
  montantMoyenClient: z.coerce.number().positive(),

  typeTransaction: z.nativeEnum(TypeTransaction),
  canalTransaction: z.nativeEnum(CanalTransaction),
  amount: z.coerce.number().positive(),
  devise: z.nativeEnum(Devise),
  paysDestination: z.string().optional().nullable(),
  villeOrigine: z.string().optional().nullable(),
  villeDestination: z.string().optional().nullable(),
  transactionInternationale: z.coerce.boolean(),

  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),

  typeAppareil: z.nativeEnum(TypeAppareil),
  typeReseau: z.nativeEnum(TypeReseau),
  nouvelAppareil: z.coerce.boolean(),
  nouvelleLocalisation: z.coerce.boolean(),

  nbTransactions1h: z.coerce.number().int().min(0),
  nbTransactions24h: z.coerce.number().int().min(0),
  ratioEcartMontant: z.coerce.number().min(0),

  deviceFingerprint: z.string().optional(),
  timestamp: z.coerce.date().optional(),
});

const TransactionListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  status: z.nativeEnum(TransactionStatus).optional(),
  userId: z.string().min(1).optional(),
});

const VerifyTransactionOtpSchema = z.object({
  userId: z.string().min(1),
  code: z.string().length(6, "Le code doit contenir 6 chiffres"),
});

export function createTransactionsController(deps: {
  transactionRepository: TransactionRepository;
  fraudDetectionService: FraudDetectionService;
  emailService: EmailService;
  otpService: OtpService;
}) {
  const toTransactionResponse = (
    transaction: Awaited<ReturnType<TransactionRepository["findById"]>> extends infer T
      ? Exclude<T, null>
      : never,
    numero?: number,
  ) => {
    const { typeCompte, user, ...rest } = transaction as typeof transaction & { user?: { name: string | null } };
    return {
      ...rest,
      accountType: typeCompte,
      userName: user?.name ?? null,
      ...(numero !== undefined ? { numero } : {}),
    };
  };

  const createTransaction = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const parsed = TransactionInputSchema.parse(req.body);
      const { timestamp, accountType, deviceFingerprint, ...rest } = parsed;
      const aiInput = { ...rest, typeCompte: accountType };

      const ipAddress =
        (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
        req.socket.remoteAddress ||
        null;
      const userAgent = (req.headers["user-agent"] as string) || null;

      const existingUser = await prisma.user.findUnique({
        where: { id: aiInput.userId },
        select: {
          id: true,
          name: true,
          email: true,
          accountFrozen: true,
          latitude: true,
          longitude: true,
          locationUpdatedAt: true,
          createdAt: true,
        },
      });
      if (!existingUser) {
        return res
          .status(404)
          .json({ message: "Utilisateur introuvable. Connectez-vous d'abord." });
      }

      if (existingUser.accountFrozen) {
        return res.status(403).json({
          message: "Votre application est gelée suite à un signalement de fraude. Veuillez vous rendre en agence bancaire.",
          accountFrozen: true,
        });
      }

      await prisma.user.update({
        where: { id: aiInput.userId },
        data: {
          typeCompte: aiInput.typeCompte,
          ...(aiInput.devise === Devise.CDF
            ? {
                montantMoyenCDF: Math.round(aiInput.montantMoyenClient),
                montantMoyenUSD: cdfToUsd(aiInput.montantMoyenClient),
              }
            : {
                montantMoyenUSD: Math.round(aiInput.montantMoyenClient * 100) / 100,
                montantMoyenCDF: usdToCdf(aiInput.montantMoyenClient),
              }),
        },
      });

      const travelService = new TravelService(prisma);
      const hasTravelDeclaration = await travelService.isLocationCoveredByTravel(
        aiInput.userId,
        aiInput.latitude,
        aiInput.longitude,
      );

      const decision = await deps.fraudDetectionService.evaluate(aiInput, {
        lastLatitude: existingUser?.latitude,
        lastLongitude: existingUser?.longitude,
        lastSeenAt: existingUser?.locationUpdatedAt ?? existingUser?.createdAt,
        currentTimestamp: timestamp ?? new Date(),
        hasTravelDeclaration,
      });

      const created = await deps.transactionRepository.create({
        ...aiInput,
        ...(timestamp ? { timestamp } : {}),
        riskScore: decision.riskScore,
        aiResponseTimeMs: decision.aiResponseTimeMs,
        status: decision.status,
        reasons: decision.reasons,
        requiresManualReview: decision.requiresManualReview,
        ipAddress,
        deviceFingerprint: deviceFingerprint ?? null,
        userAgent,
      });

      const locationUpdate =
        decision.status === TransactionStatus.OK
          ? {
              latitude: aiInput.latitude,
              longitude: aiInput.longitude,
              pays: aiInput.paysDestination ?? undefined,
              ville: aiInput.villeDestination ?? undefined,
              locationUpdatedAt: timestamp ?? new Date(),
            }
          : {};

      await prisma.user.update({
        where: { id: aiInput.userId },
        data: {
          ...locationUpdate,
          riskScore: decision.riskScore,
        },
      });

      const body: Record<string, unknown> = {
        transactionId: created.id,
        riskScore: created.riskScore,
        aiResponseTimeMs: decision.aiResponseTimeMs,
        status: created.status,
        reasons: created.reasons,
        requiresManualReview: created.requiresManualReview,
      };

      if (decision.status === TransactionStatus.VERIFY && existingUser.email) {
        const otpCode = await deps.otpService.generate(
          aiInput.userId,
          OtpType.TRANSACTION,
          created.id,
        );

        deps.emailService
          .sendTransactionOtp({
            to: existingUser.email,
            userName: existingUser.name ?? "Client",
            code: otpCode,
            transactionId: created.id,
            amount: aiInput.amount,
            devise: aiInput.devise,
          })
          .catch((err) =>
            console.error("[TxOTP] Erreur envoi email:", err),
          );

        body.requiresOtp = true;
        body.otpSentTo = deps.otpService.maskEmail(existingUser.email);
      }

      emitTransactionScored({
        transactionId: created.id,
        userId: aiInput.userId,
        riskScore: decision.riskScore,
        status: decision.status,
        reasons: decision.reasons,
        requiresManualReview: decision.requiresManualReview,
      });

      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      const [totalTx, todayTx] = await Promise.all([
        prisma.transaction.count(),
        prisma.transaction.count({ where: { createdAt: { gte: todayStart } } }),
      ]);
      emitAiStatsUpdated({
        totalTransactions: totalTx,
        lastRiskScore: decision.riskScore,
        lastStatus: decision.status,
        lastResponseTimeMs: decision.aiResponseTimeMs,
        todayCount: todayTx,
        timestamp: new Date().toISOString(),
      });

      if (
        decision.requiresManualReview &&
        accountType === TypeCompte.PREMIUM
      ) {
        const alertPayload = {
          transactionId: created.id,
          userId: aiInput.userId,
          userName: existingUser.name,
          email: existingUser.email,
          amount: aiInput.amount,
          devise: aiInput.devise,
          riskScore: decision.riskScore,
          reasons: decision.reasons,
          requiresManualReview: decision.requiresManualReview,
          timestamp: new Date().toISOString(),
        };

        emitPremiumFraudAlert(alertPayload);

        if (existingUser.email) {
          deps.emailService
            .sendPremiumFraudAlert({
              to: existingUser.email,
              userName: existingUser.name ?? "Client",
              transactionId: created.id,
              amount: aiInput.amount,
              devise: aiInput.devise,
              riskScore: decision.riskScore,
              reasons: decision.reasons,
            })
            .catch((err) =>
              console.error("[PremiumAlert] Erreur envoi email:", err),
            );
        }
      }

      return res.status(201).json(body);
    } catch (err) {
      return next(err);
    }
  };

  const listTransactionStatuses = async (
    _req: Request,
    res: Response,
  ) => {
    return res.status(200).json({
      statuses: Object.values(TransactionStatus),
    });
  };

  const listTransactions = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const query = TransactionListQuerySchema.parse(req.query);
      const skip = (query.page - 1) * query.pageSize;

      const [items, total] = await Promise.all([
        deps.transactionRepository.findPage({
          skip,
          take: query.pageSize,
          status: query.status,
          userId: query.userId,
        }),
        deps.transactionRepository.count({
          skip,
          take: query.pageSize,
          status: query.status,
          userId: query.userId,
        }),
      ]);

      const totalPages = Math.max(1, Math.ceil(total / query.pageSize));
      return res.status(200).json({
        items: items.map((transaction, index) =>
          toTransactionResponse(transaction, total - skip - index),
        ),
        pagination: {
          page: query.page,
          pageSize: query.pageSize,
          total,
          totalPages,
          hasNext: query.page < totalPages,
          hasPrev: query.page > 1,
        },
        filters: {
          status: query.status ?? null,
          userId: query.userId ?? null,
        },
      });
    } catch (err) {
      return next(err);
    }
  };

  const getTransactionById = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const idParam = req.params.id;
      const id = Array.isArray(idParam) ? idParam[0] : idParam;
      const tx = await deps.transactionRepository.findById(id);
      if (!tx) {
        return res.status(404).json({ message: "Transaction not found" });
      }
      return res.status(200).json(toTransactionResponse(tx));
    } catch (err) {
      return next(err);
    }
  };

  const verifyTransactionOtp = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const idParam = req.params.id;
      const txId = Array.isArray(idParam) ? idParam[0] : idParam;
      const { userId, code } = VerifyTransactionOtpSchema.parse(req.body);

      const tx = await prisma.transaction.findUnique({
        where: { id: txId },
      });

      if (!tx) {
        return res.status(404).json({ message: "Transaction introuvable." });
      }

      if (tx.userId !== userId) {
        return res.status(403).json({ message: "Cette transaction ne vous appartient pas." });
      }

      if (tx.status !== TransactionStatus.VERIFY) {
        return res.status(400).json({
          message: `Cette transaction est en statut "${tx.status}" et ne peut pas être vérifiée par OTP.`,
        });
      }

      const result = await deps.otpService.verify(userId, code, OtpType.TRANSACTION, txId);

      if (result.valid) {
        await prisma.transaction.update({
          where: { id: txId },
          data: { status: TransactionStatus.VERIFIED_BY_USER },
        });

        await prisma.user.update({
          where: { id: userId },
          data: {
            latitude: tx.latitude,
            longitude: tx.longitude,
            locationUpdatedAt: new Date(),
          },
        });

        emitTransactionVerified({
          transactionId: txId,
          userId,
          previousStatus: "VERIFY",
          newStatus: "VERIFIED_BY_USER",
        });

        return res.status(200).json({
          transactionId: txId,
          status: "VERIFIED_BY_USER",
          message: "Transaction vérifiée avec succès. Merci pour votre confirmation.",
        });
      }

      if (result.expired) {
        return res.status(410).json({
          message: "Code expiré. Veuillez recréer la transaction.",
        });
      }

      if (result.blocked) {
        await prisma.transaction.update({
          where: { id: txId },
          data: {
            status: TransactionStatus.BLOCK,
            reasons: [
              ...(Array.isArray(tx.reasons) ? tx.reasons as string[] : []),
              "Échec vérification OTP (3 tentatives échouées)",
            ],
          },
        });

        emitTransactionScored({
          transactionId: txId,
          userId,
          riskScore: tx.riskScore,
          status: TransactionStatus.BLOCK,
          reasons: [
            ...(Array.isArray(tx.reasons) ? tx.reasons as string[] : []),
            "Échec vérification OTP (3 tentatives échouées)",
          ],
          requiresManualReview: false,
        });

        return res.status(403).json({
          message: "Transaction bloquée après 3 tentatives échouées.",
          status: "BLOCK",
        });
      }

      return res.status(400).json({
        message: "Code incorrect.",
        remainingAttempts: result.remainingAttempts,
      });
    } catch (err) {
      return next(err);
    }
  };

  const getTransactionTrace = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const txIdRaw = req.params.id;
      const txId = Array.isArray(txIdRaw) ? txIdRaw[0] : txIdRaw;
      const tx = await prisma.transaction.findUnique({
        where: { id: txId },
        include: {
          user: {
            select: { id: true, name: true, email: true, phoneNumber: true, typeCompte: true, accountFrozen: true },
          },
          disputes: {
            orderBy: { createdAt: "desc" },
            select: { id: true, status: true, reason: true, createdAt: true },
          },
        },
      });
      if (!tx) return res.status(404).json({ message: "Transaction introuvable." });

      const recentTx = await prisma.transaction.findMany({
        where: { userId: tx.userId, id: { not: tx.id } },
        orderBy: { createdAt: "desc" },
        take: 5,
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
          latitude: true,
          longitude: true,
        },
      });

      const knownDevices = await prisma.transaction.findMany({
        where: { userId: tx.userId, deviceFingerprint: { not: null } },
        distinct: ["deviceFingerprint"],
        select: { deviceFingerprint: true },
      });

      const knownIPs = await prisma.transaction.findMany({
        where: { userId: tx.userId, ipAddress: { not: null } },
        distinct: ["ipAddress"],
        select: { ipAddress: true },
      });

      return res.status(200).json({
        transaction: {
          id: tx.id,
          userId: tx.userId,
          amount: tx.amount,
          devise: tx.devise,
          typeTransaction: tx.typeTransaction,
          canalTransaction: tx.canalTransaction,
          status: tx.status,
          riskScore: tx.riskScore,
          aiResponseTimeMs: tx.aiResponseTimeMs,
          reasons: tx.reasons,
          requiresManualReview: tx.requiresManualReview,
          timestamp: tx.timestamp,
          createdAt: tx.createdAt,
        },
        trace: {
          ipAddress: tx.ipAddress,
          deviceFingerprint: tx.deviceFingerprint,
          userAgent: tx.userAgent,
          location: {
            latitude: tx.latitude,
            longitude: tx.longitude,
            paysDestination: tx.paysDestination,
            villeOrigine: tx.villeOrigine,
            villeDestination: tx.villeDestination,
          },
          wasNewDevice: tx.nouvelAppareil,
          wasNewLocation: tx.nouvelleLocalisation,
          typeAppareil: tx.typeAppareil,
          typeReseau: tx.typeReseau,
          transactionInternationale: tx.transactionInternationale,
        },
        user: tx.user,
        disputes: tx.disputes,
        userHistory: {
          recentTransactions: recentTx,
          knownDevices: knownDevices.map((d) => d.deviceFingerprint).filter(Boolean),
          knownIPs: knownIPs.map((d) => d.ipAddress).filter(Boolean),
        },
      });
    } catch (err) {
      return next(err);
    }
  };

  return {
    createTransaction,
    listTransactionStatuses,
    listTransactions,
    getTransactionById,
    getTransactionTrace,
    verifyTransactionOtp,
  };
}
