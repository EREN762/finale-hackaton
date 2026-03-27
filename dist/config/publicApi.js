"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.API_BASE_URL = exports.PUBLIC_BASE_URL = exports.API_PREFIX = void 0;
const port = Number(process.env.PORT || 3000);
const prefix = `/${(process.env.API_PREFIX ?? "bankapi").replace(/^\/+|\/+$/g, "")}`;
const publicBase = process.env.PUBLIC_BASE_URL?.trim() || `http://localhost:${port}`;
exports.API_PREFIX = prefix;
exports.PUBLIC_BASE_URL = publicBase;
exports.API_BASE_URL = `${publicBase}${prefix}`;
