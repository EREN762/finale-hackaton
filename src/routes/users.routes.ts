import { Router } from "express";
import { prisma } from "../config/prisma";
import { GeoService } from "../services/GeoService";
import { UserService } from "../services/UserService";
import { createUsersController } from "../controllers/users.controller";

export const usersRouter = Router();

const geoService = new GeoService(prisma);
const userService = new UserService(prisma, geoService);
const controller = createUsersController({ geoService, userService });

usersRouter.get("/locations", controller.listLocations);
usersRouter.put("/users/:id/simulate-location", controller.simulateLocation);
usersRouter.post("/users/:id/freeze", controller.freezeAccount);
usersRouter.post("/users/:id/unfreeze", controller.unfreezeAccount);
usersRouter.post("/users/:id/declare-travel", controller.declareTravel);
usersRouter.get("/users/:id/travel", controller.listTravelDeclarations);
usersRouter.get("/users/:id/travel/active", controller.getActiveTravelDeclarations);
usersRouter.post("/users/:id/travel/:declarationId/cancel", controller.cancelTravelDeclaration);
usersRouter.post("/users/seed-demo", controller.seedDemoUsers);

