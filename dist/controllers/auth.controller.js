"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createAuthController = createAuthController;
const zod_1 = require("zod");
const LoginSchema = zod_1.z.object({
    name: zod_1.z.string().min(1).optional(),
    phoneNumber: zod_1.z
        .string()
        .regex(/^\+\d{8,15}$/, "Le numéro doit être au format international (ex: +243...)"),
});
function createAuthController(authService) {
    const loginOrRegister = async (req, res, next) => {
        try {
            const payload = LoginSchema.parse(req.body);
            const user = await authService.loginOrRegister(payload);
            return res.status(200).json({
                id: user.id,
                name: user.name,
                phoneNumber: user.phoneNumber,
                accountType: user.typeCompte,
                riskScore: user.riskScore,
            });
        }
        catch (error) {
            return next(error);
        }
    };
    return { loginOrRegister };
}
