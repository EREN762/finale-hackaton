import type { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../config/prisma";
import { GeoService } from "../services/GeoService";
import { UserService } from "../services/UserService";
import { TravelService } from "../services/travel/TravelService";
import { emitAccountFrozen, emitAccountUnfrozen } from "../realtime/emit";

const SimulateLocationSchema = z.object({
  location: z.string().min(1),
});

const DeclareTraveSchema = z.object({
  destination: z.string().min(1),
  pays: z.string().optional(),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
});

export function createUsersController(deps: {
  geoService: GeoService;
  userService: UserService;
}) {
  const simulateLocation = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const payload = SimulateLocationSchema.parse(req.body);
      const idParam = req.params.id;
      const userId = Array.isArray(idParam) ? idParam[0] : idParam;
      const user = await deps.geoService.simulateUserLocation(
        userId,
        payload.location,
      );

      return res.status(200).json({
        id: user.id,
        latitude: user.latitude,
        longitude: user.longitude,
        pays: user.pays,
        ville: user.ville,
      });
    } catch (error) {
      return next(error);
    }
  };

  const seedDemoUsers = async (
    _req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const users = await deps.userService.seedDemoUsers();
      return res.status(200).json({ users });
    } catch (error) {
      return next(error);
    }
  };

  const listLocations = async (
    _req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const locations = deps.geoService.getAvailableLocations();
      return res.status(200).json({ locations });
    } catch (error) {
      return next(error);
    }
  };

  const freezeAccount = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rawId = req.params.id;
      const userId = Array.isArray(rawId) ? rawId[0] : rawId;
      const { reason } = z.object({ reason: z.string().min(1) }).parse(req.body);
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user) return res.status(404).json({ message: "Utilisateur introuvable." });
      if (user.accountFrozen) return res.status(409).json({ message: "Application déjà gelée." });

      await prisma.user.update({
        where: { id: userId },
        data: { accountFrozen: true, frozenAt: new Date(), frozenReason: reason },
      });

      emitAccountFrozen({ userId, reason, timestamp: new Date().toISOString() });

      return res.status(200).json({
        userId,
        accountFrozen: true,
        message: "Application gelée avec succès.",
      });
    } catch (err) {
      return next(err);
    }
  };

  const unfreezeAccount = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rawId = req.params.id;
      const userId = Array.isArray(rawId) ? rawId[0] : rawId;
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user) return res.status(404).json({ message: "Utilisateur introuvable." });
      if (!user.accountFrozen) return res.status(409).json({ message: "Application n'est pas gelée." });

      await prisma.user.update({
        where: { id: userId },
        data: { accountFrozen: false, frozenAt: null, frozenReason: null },
      });

      emitAccountUnfrozen({ userId, timestamp: new Date().toISOString() });

      return res.status(200).json({
        userId,
        accountFrozen: false,
        message: "Application dégelée avec succès.",
      });
    } catch (err) {
      return next(err);
    }
  };

  const travelService = new TravelService(prisma);

  const declareTravel = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rawId = req.params.id;
      const userId = Array.isArray(rawId) ? rawId[0] : rawId;
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user) return res.status(404).json({ message: "Utilisateur introuvable." });

      const input = DeclareTraveSchema.parse(req.body);
      const declaration = await travelService.declare({ userId, ...input });

      return res.status(201).json({
        declaration,
        message: `Voyage déclaré vers ${input.destination}. Vos transactions seront assouplies dans cette zone du ${input.startDate.toLocaleDateString("fr-FR")} au ${input.endDate.toLocaleDateString("fr-FR")}.`,
      });
    } catch (err: any) {
      if (err.statusCode) return res.status(err.statusCode).json({ message: err.message });
      return next(err);
    }
  };

  const listTravelDeclarations = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rawId = req.params.id;
      const userId = Array.isArray(rawId) ? rawId[0] : rawId;
      const declarations = await travelService.getAllForUser(userId);
      return res.status(200).json({ declarations });
    } catch (err) {
      return next(err);
    }
  };

  const getActiveTravelDeclarations = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rawId = req.params.id;
      const userId = Array.isArray(rawId) ? rawId[0] : rawId;
      const declarations = await travelService.getActiveForUser(userId);
      return res.status(200).json({ declarations });
    } catch (err) {
      return next(err);
    }
  };

  const cancelTravelDeclaration = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rawUserId = req.params.id;
      const userId = Array.isArray(rawUserId) ? rawUserId[0] : rawUserId;
      const rawDeclId = req.params.declarationId;
      const declarationId = Array.isArray(rawDeclId) ? rawDeclId[0] : rawDeclId;

      const cancelled = await travelService.cancel(declarationId, userId);
      return res.status(200).json({
        declaration: cancelled,
        message: "Déclaration de voyage annulée.",
      });
    } catch (err: any) {
      if (err.statusCode) return res.status(err.statusCode).json({ message: err.message });
      return next(err);
    }
  };

  return {
    simulateLocation,
    seedDemoUsers,
    listLocations,
    freezeAccount,
    unfreezeAccount,
    declareTravel,
    listTravelDeclarations,
    getActiveTravelDeclarations,
    cancelTravelDeclaration,
  };
}

