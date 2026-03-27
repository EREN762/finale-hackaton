import type { Server as HttpServer } from "http";
import { Server } from "socket.io";
import { setRealtimeIO } from "./io";

export function setupRealtime(httpServer: HttpServer) {
  const io = new Server(httpServer, {
    path: "/socket.io",
    cors: { origin: "*", methods: ["GET", "POST"] },
  });

  setRealtimeIO(io);

  io.on("connection", (socket) => {
    socket.on("join_user", (userId: unknown) => {
      if (typeof userId === "string" && userId.length > 0) {
        socket.join(`user:${userId}`);
      }
    });
  });

  return io;
}
