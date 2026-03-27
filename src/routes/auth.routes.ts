import { Router } from "express";
import { prisma } from "../config/prisma";
import { AuthService } from "../services/AuthService";
import { OtpService } from "../services/otp/OtpService";
import { EmailService } from "../services/email/EmailService";
import { createAuthController } from "../controllers/auth.controller";

export const authRouter = Router();

const authService = new AuthService(prisma);
const otpService = new OtpService(prisma);
const emailService = new EmailService();

const controller = createAuthController({ authService, otpService, emailService });

authRouter.post("/auth/login-or-register", controller.loginOrRegister);
authRouter.post("/auth/verify-otp", controller.verifyOtp);
