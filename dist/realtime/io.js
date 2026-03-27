"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.setRealtimeIO = setRealtimeIO;
exports.getRealtimeIO = getRealtimeIO;
let io = null;
function setRealtimeIO(instance) {
    io = instance;
}
function getRealtimeIO() {
    return io;
}
