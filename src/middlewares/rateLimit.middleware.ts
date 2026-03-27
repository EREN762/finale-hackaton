import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import type { Request, Response } from "express";

/** Cle de rate limit par client (IPv4 tel quel, IPv6 en sous-reseau pour eviter le contournement). */
function limitKeyByIp(req: Request): string {
  return ipKeyGenerator(req.ip ?? "127.0.0.1");
}

function rateLimitResponse(res: Response, message: string) {
  const retryAfter = res.getHeader("Retry-After");
  const retryAfterSeconds =
    typeof retryAfter === "number"
      ? retryAfter
      : typeof retryAfter === "string"
        ? parseInt(retryAfter, 10) || 60
        : 60;

  res.status(429).json({ message, retryAfterSeconds });
}

export const globalLimiter = rateLimit({
  windowMs: 60_000,
  limit: 100,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: limitKeyByIp,
  handler: (_req, res) =>
    rateLimitResponse(
      res,
      "Trop de requetes. Veuillez patienter avant de reessayer.",
    ),
});

export const authLimiter = rateLimit({
  windowMs: 60_000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: limitKeyByIp,
  handler: (_req, res) => {
    const retryAfter = res.getHeader("Retry-After");
    const seconds =
      typeof retryAfter === "number"
        ? retryAfter
        : typeof retryAfter === "string"
          ? parseInt(retryAfter, 10) || 60
          : 60;
    rateLimitResponse(
      res,
      `Trop de tentatives de connexion. Veuillez patienter ${seconds} secondes.`,
    );
  },
});

export const retrainLimiter = rateLimit({
  windowMs: 10 * 60_000,
  limit: 3,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: limitKeyByIp,
  handler: (_req, res) =>
    rateLimitResponse(
      res,
      "Le re-entrainement a deja ete declenche recemment. Veuillez patienter.",
    ),
});
