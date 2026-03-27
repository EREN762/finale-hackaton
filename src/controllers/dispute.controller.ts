import type { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { DisputeStatus } from "@prisma/client";
import type { DisputeService } from "../services/dispute/DisputeService";
import type { EmailService } from "../services/email/EmailService";
import {
  emitDisputeOpened,
  emitDisputeUpdated,
  emitAccountFrozen,
  emitAccountUnfrozen,
} from "../realtime/emit";

const CreateDisputeSchema = z.object({
  transactionId: z.string().min(1),
  userId: z.string().min(1),
  reason: z.string().min(3, "La raison doit contenir au moins 3 caractères."),
  description: z.string().optional(),
});

const UpdateDisputeSchema = z.object({
  status: z.nativeEnum(DisputeStatus),
  resolution: z.string().optional(),
  resolvedBy: z.string().optional(),
});

const DisputeListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  status: z.nativeEnum(DisputeStatus).optional(),
  userId: z.string().min(1).optional(),
});

export function createDisputeController(deps: {
  disputeService: DisputeService;
  emailService: EmailService;
}) {
  const create = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = CreateDisputeSchema.parse(req.body);
      const dispute = await deps.disputeService.create(input);

      emitDisputeOpened({
        disputeId: dispute.id,
        transactionId: dispute.transactionId,
        userId: dispute.userId,
        reason: dispute.reason,
        timestamp: dispute.createdAt.toISOString(),
      });

      emitAccountFrozen({
        userId: dispute.userId,
        reason: `Signalement de fraude — transaction ${dispute.transactionId}`,
        timestamp: new Date().toISOString(),
      });

      return res.status(201).json({
        dispute,
        accountFrozen: true,
        message: "Signalement enregistré. Votre application a été gelée par mesure de sécurité. Veuillez vous rendre en agence bancaire pour le suivi.",
      });
    } catch (err: any) {
      if (err.statusCode) return res.status(err.statusCode).json({ message: err.message });
      return next(err);
    }
  };

  const list = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = DisputeListQuerySchema.parse(req.query);
      const skip = (query.page - 1) * query.pageSize;
      const { items, total } = await deps.disputeService.findPage({
        skip,
        take: query.pageSize,
        status: query.status,
        userId: query.userId,
      });
      const totalPages = Math.max(1, Math.ceil(total / query.pageSize));
      return res.status(200).json({
        items,
        pagination: {
          page: query.page,
          pageSize: query.pageSize,
          total,
          totalPages,
          hasNext: query.page < totalPages,
          hasPrev: query.page > 1,
        },
      });
    } catch (err) {
      return next(err);
    }
  };

  const getById = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const dispute = await deps.disputeService.findById(id);
      return res.status(200).json(dispute);
    } catch (err: any) {
      if (err.statusCode) return res.status(err.statusCode).json({ message: err.message });
      return next(err);
    }
  };

  const updateStatus = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = UpdateDisputeSchema.parse(req.body);
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const updated = await deps.disputeService.updateStatus(id, input);

      emitDisputeUpdated({
        disputeId: updated.id,
        transactionId: updated.transactionId,
        userId: updated.userId,
        newStatus: updated.status,
        resolution: updated.resolution,
        timestamp: updated.updatedAt.toISOString(),
      });

      if (
        updated.status === DisputeStatus.REJECTED ||
        updated.status === DisputeStatus.RESOLVED
      ) {
        emitAccountUnfrozen({
          userId: updated.userId,
          timestamp: new Date().toISOString(),
        });
      }

      const messages: Record<string, string> = {
        INVESTIGATING: "Signalement pris en charge par un agent.",
        CONFIRMED: "Fraude confirmée. La transaction a été marquée comme frauduleuse. Le client doit se rendre en agence pour le remboursement.",
        REJECTED: "Signalement rejeté. La transaction est considérée comme légitime. L'application a été dégelée.",
        RESOLVED: "Dossier clôturé.",
      };

      return res.status(200).json({
        dispute: updated,
        message: messages[updated.status] ?? "Statut mis à jour.",
      });
    } catch (err: any) {
      if (err.statusCode) return res.status(err.statusCode).json({ message: err.message });
      return next(err);
    }
  };

  const getStats = async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const stats = await deps.disputeService.getStats();
      return res.status(200).json(stats);
    } catch (err) {
      return next(err);
    }
  };

  return { create, list, getById, updateStatus, getStats };
}
