import type { Server as SocketIOServer } from "socket.io";

let io: SocketIOServer | null = null;

export function setRealtimeIO(instance: SocketIOServer) {
  io = instance;
}

export function getRealtimeIO(): SocketIOServer | null {
  return io;
}
