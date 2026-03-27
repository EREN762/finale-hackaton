"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.setupRealtime = setupRealtime;
const socket_io_1 = require("socket.io");
const io_1 = require("./io");
function setupRealtime(httpServer) {
    const io = new socket_io_1.Server(httpServer, {
        path: "/socket.io",
        cors: { origin: "*", methods: ["GET", "POST"] },
    });
    (0, io_1.setRealtimeIO)(io);
    io.on("connection", (socket) => {
        socket.on("join_user", (userId) => {
            if (typeof userId === "string" && userId.length > 0) {
                socket.join(`user:${userId}`);
            }
        });
    });
    return io;
}
