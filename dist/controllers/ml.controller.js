"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createMlController = createMlController;
const zod_1 = require("zod");
const RetrainInputSchema = zod_1.z.object({
    initiatedBy: zod_1.z.string().optional(),
    source: zod_1.z.string().optional(),
});
function createMlController(retrainService) {
    const retrain = async (req, res, next) => {
        try {
            const input = RetrainInputSchema.parse(req.body ?? {});
            const result = await retrainService.trigger(input);
            return res.status(202).json({
                message: "Re-entrainement IA déclenché",
                ...result,
            });
        }
        catch (error) {
            return next(error);
        }
    };
    return { retrain };
}
