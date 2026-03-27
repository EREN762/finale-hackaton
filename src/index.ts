import "dotenv/config";
import http from "http";
import app from "./app";
import { setupRealtime } from "./realtime/websocket";
import { API_BASE_URL, API_VERSIONED_URL, API_VERSION, PUBLIC_BASE_URL } from "./config/publicApi";

const port = Number(process.env.PORT || 3000);
const server = http.createServer(app);

setupRealtime(server);

server.listen(port, () => {
  console.log(`Backend anti-fraude sur le port ${port} (Socket.IO + HTTP)`);
  console.log(`API ${API_VERSION}          : ${API_VERSIONED_URL}`);
  console.log(`Config            : ${API_BASE_URL}/config`);
  console.log(`Documentation     : ${API_BASE_URL}/api-docs`);
  console.log(`Socket.IO         : ${PUBLIC_BASE_URL}/socket.io`);
});
