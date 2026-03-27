"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createUsersController = createUsersController;
const zod_1 = require("zod");
const SimulateLocationSchema = zod_1.z.object({
    location: zod_1.z.string().min(1),
});
function createUsersController(deps) {
    const simulateLocation = async (req, res, next) => {
        try {
            const payload = SimulateLocationSchema.parse(req.body);
            const idParam = req.params.id;
            const userId = Array.isArray(idParam) ? idParam[0] : idParam;
            const user = await deps.geoService.simulateUserLocation(userId, payload.location);
            return res.status(200).json({
                id: user.id,
                latitude: user.latitude,
                longitude: user.longitude,
                pays: user.pays,
                ville: user.ville,
            });
        }
        catch (error) {
            return next(error);
        }
    };
    const seedDemoUsers = async (_req, res, next) => {
        try {
            const users = await deps.userService.seedDemoUsers();
            return res.status(200).json({ users });
        }
        catch (error) {
            return next(error);
        }
    };
    return { simulateLocation, seedDemoUsers };
}
