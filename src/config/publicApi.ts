const port = Number(process.env.PORT || 3000);
const prefix = `/${(process.env.API_PREFIX ?? "bankapi").replace(/^\/+|\/+$/g, "")}`;
const publicBase = process.env.PUBLIC_BASE_URL?.trim() || `http://localhost:${port}`;
const version = process.env.API_VERSION ?? "v1";

export const API_PREFIX = prefix;
export const API_VERSION = version;
export const API_VERSIONED_PREFIX = `${prefix}/${version}`;
export const PUBLIC_BASE_URL = publicBase;
export const API_BASE_URL = `${publicBase}${prefix}`;
export const API_VERSIONED_URL = `${publicBase}${prefix}/${version}`;
