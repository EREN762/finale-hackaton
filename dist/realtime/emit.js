"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.emitTransactionScored = emitTransactionScored;
const io_1 = require("./io");
/** Diffusion à tous les abonnés Socket.IO (filtrer par userId côté client si besoin). */
function emitTransactionScored(payload) {
    (0, io_1.getRealtimeIO)()?.emit("transaction:scored", payload);
}
