"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.configRouter = void 0;
const express_1 = require("express");
const publicApi_1 = require("../config/publicApi");
exports.configRouter = (0, express_1.Router)();
exports.configRouter.get("/config", (_req, res) => {
    return res.status(200).json({
        apiBaseUrl: publicApi_1.API_BASE_URL,
        publicBaseUrl: publicApi_1.PUBLIC_BASE_URL,
        apiPrefix: publicApi_1.API_PREFIX,
        socketPath: "/socket.io",
        socketUrl: publicApi_1.PUBLIC_BASE_URL,
        docs: `${publicApi_1.API_BASE_URL}/api-docs`,
        endpoints: {
            transactions: `${publicApi_1.API_BASE_URL}/transactions`,
            statuses: `${publicApi_1.API_BASE_URL}/transactions/statuses`,
            auth: `${publicApi_1.API_BASE_URL}/auth/login-or-register`,
            seedDemo: `${publicApi_1.API_BASE_URL}/users/seed-demo`,
            simulateLocation: `${publicApi_1.API_BASE_URL}/users/:id/simulate-location`,
            mlRetrain: `${publicApi_1.API_BASE_URL}/ml/retrain`,
        },
    });
});
