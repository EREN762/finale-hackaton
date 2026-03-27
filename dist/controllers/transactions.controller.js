"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createTransactionsController = createTransactionsController;
const zod_1 = require("zod");
const client_1 = require("@prisma/client");
const prisma_1 = require("../config/prisma");
const fx_1 = require("../config/fx");
const emit_1 = require("../realtime/emit");
const TransactionInputSchema = zod_1.z.object({
    userId: zod_1.z.string().min(1),
    accountType: zod_1.z.nativeEnum(client_1.TypeCompte),
    montantMoyenClient: zod_1.z.coerce.number().positive(),
    typeTransaction: zod_1.z.nativeEnum(client_1.TypeTransaction),
    canalTransaction: zod_1.z.nativeEnum(client_1.CanalTransaction),
    amount: zod_1.z.coerce.number().positive(),
    devise: zod_1.z.nativeEnum(client_1.Devise),
    paysDestination: zod_1.z.string().optional().nullable(),
    villeOrigine: zod_1.z.string().optional().nullable(),
    villeDestination: zod_1.z.string().optional().nullable(),
    transactionInternationale: zod_1.z.coerce.boolean(),
    latitude: zod_1.z.coerce.number().min(-90).max(90),
    longitude: zod_1.z.coerce.number().min(-180).max(180),
    typeAppareil: zod_1.z.nativeEnum(client_1.TypeAppareil),
    typeReseau: zod_1.z.nativeEnum(client_1.TypeReseau),
    nouvelAppareil: zod_1.z.coerce.boolean(),
    nouvelleLocalisation: zod_1.z.coerce.boolean(),
    nbTransactions1h: zod_1.z.coerce.number().int().min(0),
    nbTransactions24h: zod_1.z.coerce.number().int().min(0),
    ratioEcartMontant: zod_1.z.coerce.number().min(0),
    timestamp: zod_1.z.coerce.date().optional(),
});
const TransactionListQuerySchema = zod_1.z.object({
    page: zod_1.z.coerce.number().int().min(1).default(1),
    pageSize: zod_1.z.coerce.number().int().min(1).max(100).default(20),
    status: zod_1.z.nativeEnum(client_1.TransactionStatus).optional(),
    userId: zod_1.z.string().min(1).optional(),
});
function createTransactionsController(deps) {
    const toTransactionResponse = (transaction) => {
        const { typeCompte, ...rest } = transaction;
        return {
            ...rest,
            accountType: typeCompte,
        };
    };
    const createTransaction = async (req, res, next) => {
        try {
            const parsed = TransactionInputSchema.parse(req.body);
            const { timestamp, accountType, ...rest } = parsed;
            const aiInput = { ...rest, typeCompte: accountType };
            const existingUser = await prisma_1.prisma.user.findUnique({
                where: { id: aiInput.userId },
            });
            if (!existingUser) {
                return res
                    .status(404)
                    .json({ message: "Utilisateur introuvable. Connectez-vous d'abord." });
            }
            await prisma_1.prisma.user.update({
                where: { id: aiInput.userId },
                data: {
                    typeCompte: aiInput.typeCompte,
                    ...(aiInput.devise === client_1.Devise.CDF
                        ? {
                            montantMoyenCDF: Math.round(aiInput.montantMoyenClient),
                            montantMoyenUSD: (0, fx_1.cdfToUsd)(aiInput.montantMoyenClient),
                        }
                        : {
                            montantMoyenUSD: Math.round(aiInput.montantMoyenClient * 100) / 100,
                            montantMoyenCDF: (0, fx_1.usdToCdf)(aiInput.montantMoyenClient),
                        }),
                },
            });
            const decision = await deps.fraudDetectionService.evaluate(aiInput, {
                lastLatitude: existingUser?.latitude,
                lastLongitude: existingUser?.longitude,
                lastSeenAt: existingUser?.locationUpdatedAt ?? existingUser?.createdAt,
                currentTimestamp: timestamp ?? new Date(),
            });
            const created = await deps.transactionRepository.create({
                ...aiInput,
                ...(timestamp ? { timestamp } : {}),
                riskScore: decision.riskScore,
                status: decision.status,
                reasons: decision.reasons,
                requiresManualReview: decision.requiresManualReview,
            });
            await prisma_1.prisma.user.update({
                where: { id: aiInput.userId },
                data: {
                    latitude: aiInput.latitude,
                    longitude: aiInput.longitude,
                    pays: aiInput.paysDestination ?? undefined,
                    ville: aiInput.villeDestination ?? undefined,
                    locationUpdatedAt: timestamp ?? new Date(),
                    riskScore: decision.riskScore,
                },
            });
            const body = {
                transactionId: created.id,
                riskScore: created.riskScore,
                status: created.status,
                reasons: created.reasons,
                requiresManualReview: created.requiresManualReview,
            };
            (0, emit_1.emitTransactionScored)({
                transactionId: created.id,
                userId: aiInput.userId,
                riskScore: decision.riskScore,
                status: decision.status,
                reasons: decision.reasons,
                requiresManualReview: decision.requiresManualReview,
            });
            return res.status(201).json(body);
        }
        catch (err) {
            return next(err);
        }
    };
    const listTransactionStatuses = async (_req, res) => {
        return res.status(200).json({
            statuses: Object.values(client_1.TransactionStatus),
        });
    };
    const listTransactions = async (req, res, next) => {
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
                items: items.map((transaction) => toTransactionResponse(transaction)),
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
        }
        catch (err) {
            return next(err);
        }
    };
    const getTransactionById = async (req, res, next) => {
        try {
            const idParam = req.params.id;
            const id = Array.isArray(idParam) ? idParam[0] : idParam;
            const tx = await deps.transactionRepository.findById(id);
            if (!tx) {
                return res.status(404).json({ message: "Transaction not found" });
            }
            return res.status(200).json(toTransactionResponse(tx));
        }
        catch (err) {
            return next(err);
        }
    };
    return {
        createTransaction,
        listTransactionStatuses,
        listTransactions,
        getTransactionById,
    };
}
