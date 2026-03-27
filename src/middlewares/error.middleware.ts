import { ZodError } from "zod";
import type { NextFunction, Request, Response } from "express";

export function errorMiddleware(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      message: "Validation error",
      issues: err.issues,
    });
  }

  // eslint-disable-next-line no-console
  console.error(err);

  return res.status(500).json({
    message: "Internal server error",
  });
}

