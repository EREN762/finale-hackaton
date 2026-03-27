"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const http_1 = __importDefault(require("http"));
const app_1 = __importDefault(require("./app"));
const websocket_1 = require("./realtime/websocket");
const publicApi_1 = require("./config/publicApi");
const port = Number(process.env.PORT || 3000);
const server = http_1.default.createServer(app_1.default);
(0, websocket_1.setupRealtime)(server);
server.listen(port, () => {
    console.log(`Backend anti-fraude sur le port ${port} (Socket.IO + HTTP)`);
    console.log(`Base API          : ${publicApi_1.API_BASE_URL}`);
    console.log(`Documentation     : ${publicApi_1.API_BASE_URL}/api-docs`);
    console.log(`Socket.IO         : ${publicApi_1.PUBLIC_BASE_URL}/socket.io`);
});
