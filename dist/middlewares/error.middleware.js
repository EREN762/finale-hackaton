"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.errorMiddleware = errorMiddleware;
const zod_1 = require("zod");
function errorMiddleware(err, _req, res, _next) {
    if (err instanceof zod_1.ZodError) {
        return res.status(400).json({
            message: "Validation error",
            issues: err.issues,
        });
    }
    // eslint-disable-next-line no-console
    console.error(err);
    return res.status(500).json({
        message: "Internal server error",
    });
}
