import type { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { OtpType } from "@prisma/client";
import { AuthService } from "../services/AuthService";
import type { OtpService } from "../services/otp/OtpService";
import type { EmailService } from "../services/email/EmailService";
import { prisma } from "../config/prisma";

const LoginSchema = z.object({
  name: z.string().min(1).optional(),
  email: z.string().email("Adresse email invalide"),
  phoneNumber: z
    .string()
    .regex(/^\+\d{8,15}$/, "Le numéro doit être au format international (ex: +243...)"),
});

const VerifyOtpSchema = z.object({
  userId: z.string().min(1),
  code: z.string().length(6, "Le code doit contenir 6 chiffres"),
});

export function createAuthController(deps: {
  authService: AuthService;
  otpService: OtpService;
  emailService: EmailService;
}) {
  const loginOrRegister = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const payload = LoginSchema.parse(req.body);
      const user = await deps.authService.loginOrRegister(payload);

      const code = await deps.otpService.generate(user.id, OtpType.LOGIN);

      deps.emailService
        .sendLoginOtp({
          to: user.email!,
          userName: user.name ?? "Utilisateur",
          code,
        })
        .catch((err) =>
          console.error("[Auth] Erreur envoi OTP email:", err),
        );

      return res.status(200).json({
        requiresOtp: true,
        userId: user.id,
        otpSentTo: deps.otpService.maskEmail(user.email!),
        message: "Code de vérification envoyé par email",
      });
    } catch (error) {
      return next(error);
    }
  };

  const verifyOtp = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const { userId, code } = VerifyOtpSchema.parse(req.body);

      const result = await deps.otpService.verify(userId, code, OtpType.LOGIN);

      if (result.valid) {
        const user = await prisma.user.findUnique({
          where: { id: userId },
        });

        if (!user) {
          return res.status(404).json({ message: "Utilisateur introuvable." });
        }

        return res.status(200).json({
          id: user.id,
          name: user.name,
          email: user.email,
          phoneNumber: user.phoneNumber,
          accountType: user.typeCompte,
          riskScore: user.riskScore,
        });
      }

      if (result.expired) {
        return res.status(410).json({
          message: "Code expiré. Veuillez vous reconnecter pour recevoir un nouveau code.",
        });
      }

      if (result.blocked) {
        return res.status(429).json({
          message: "Trop de tentatives échouées. Veuillez patienter 15 minutes avant de réessayer.",
          retryAfterSeconds: 900,
        });
      }

      return res.status(400).json({
        message: "Code incorrect.",
        remainingAttempts: result.remainingAttempts,
      });
    } catch (error) {
      return next(error);
    }
  };

  return { loginOrRegister, verifyOtp };
}
