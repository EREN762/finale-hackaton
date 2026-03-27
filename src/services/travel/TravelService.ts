import { PrismaClient } from "@prisma/client";

export class TravelService {
  constructor(private readonly prisma: PrismaClient) {}

  async declare(input: {
    userId: string;
    destination: string;
    pays?: string;
    latitude: number;
    longitude: number;
    startDate: Date;
    endDate: Date;
  }) {
    if (input.endDate <= input.startDate) {
      throw new TravelValidationError("La date de fin doit être après la date de début.");
    }

    const maxDays = 90;
    const diffDays = (input.endDate.getTime() - input.startDate.getTime()) / (1000 * 60 * 60 * 24);
    if (diffDays > maxDays) {
      throw new TravelValidationError(`La durée maximale est de ${maxDays} jours.`);
    }

    return this.prisma.travelDeclaration.create({
      data: {
        userId: input.userId,
        destination: input.destination,
        pays: input.pays,
        latitude: input.latitude,
        longitude: input.longitude,
        startDate: input.startDate,
        endDate: input.endDate,
      },
    });
  }

  async getActiveForUser(userId: string) {
    const now = new Date();
    return this.prisma.travelDeclaration.findMany({
      where: {
        userId,
        active: true,
        startDate: { lte: now },
        endDate: { gte: now },
      },
      orderBy: { startDate: "asc" },
    });
  }

  async getAllForUser(userId: string) {
    return this.prisma.travelDeclaration.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });
  }

  async cancel(id: string, userId: string) {
    const decl = await this.prisma.travelDeclaration.findUnique({ where: { id } });
    if (!decl) throw new TravelNotFoundError("Déclaration de voyage introuvable.");
    if (decl.userId !== userId) throw new TravelForbiddenError("Cette déclaration ne vous appartient pas.");

    return this.prisma.travelDeclaration.update({
      where: { id },
      data: { active: false },
    });
  }

  /**
   * Verifie si la position d'une transaction correspond a une declaration de voyage active.
   * Retourne true si un voyage couvre cette localisation (rayon de 200km).
   */
  async isLocationCoveredByTravel(
    userId: string,
    transactionLat: number,
    transactionLon: number,
  ): Promise<boolean> {
    const activeDeclarations = await this.getActiveForUser(userId);
    if (activeDeclarations.length === 0) return false;

    for (const decl of activeDeclarations) {
      const dist = haversineKm(decl.latitude, decl.longitude, transactionLat, transactionLon);
      if (dist <= 200) return true;
    }
    return false;
  }
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export class TravelValidationError extends Error {
  readonly statusCode = 400;
  constructor(message: string) { super(message); this.name = "TravelValidationError"; }
}
export class TravelNotFoundError extends Error {
  readonly statusCode = 404;
  constructor(message: string) { super(message); this.name = "TravelNotFoundError"; }
}
export class TravelForbiddenError extends Error {
  readonly statusCode = 403;
  constructor(message: string) { super(message); this.name = "TravelForbiddenError"; }
}
