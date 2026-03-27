import { randomInt } from "crypto";
import { OtpType, PrismaClient } from "@prisma/client";

const OTP_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes
const MAX_ATTEMPTS = 3;

export type OtpVerifyResult =
  | { valid: true }
  | { valid: false; expired: boolean; remainingAttempts: number; blocked: boolean };

export class OtpService {
  constructor(private readonly prisma: PrismaClient) {}

  async generate(
    userId: string,
    type: OtpType,
    targetId?: string,
  ): Promise<string> {
    await this.prisma.otp.updateMany({
      where: {
        userId,
        type,
        ...(targetId ? { targetId } : {}),
        verified: false,
      },
      data: { verified: true },
    });

    const code = randomInt(100_000, 999_999).toString();

    await this.prisma.otp.create({
      data: {
        userId,
        code,
        type,
        targetId: targetId ?? null,
        expiresAt: new Date(Date.now() + OTP_EXPIRY_MS),
      },
    });

    return code;
  }

  async verify(
    userId: string,
    code: string,
    type: OtpType,
    targetId?: string,
  ): Promise<OtpVerifyResult> {
    const otp = await this.prisma.otp.findFirst({
      where: {
        userId,
        type,
        ...(targetId ? { targetId } : {}),
        verified: false,
      },
      orderBy: { createdAt: "desc" },
    });

    if (!otp) {
      return { valid: false, expired: true, remainingAttempts: 0, blocked: false };
    }

    if (otp.expiresAt < new Date()) {
      return { valid: false, expired: true, remainingAttempts: 0, blocked: false };
    }

    if (otp.attempts >= MAX_ATTEMPTS) {
      return { valid: false, expired: false, remainingAttempts: 0, blocked: true };
    }

    if (otp.code !== code) {
      const updated = await this.prisma.otp.update({
        where: { id: otp.id },
        data: { attempts: { increment: 1 } },
      });

      const remaining = MAX_ATTEMPTS - updated.attempts;
      return {
        valid: false,
        expired: false,
        remainingAttempts: remaining,
        blocked: remaining <= 0,
      };
    }

    await this.prisma.otp.update({
      where: { id: otp.id },
      data: { verified: true },
    });

    return { valid: true };
  }

  maskEmail(email: string): string {
    const [local, domain] = email.split("@");
    if (!local || !domain) return "***@***";
    if (local.length <= 2) return `${local[0]}***@${domain}`;
    return `${local[0]}${"*".repeat(local.length - 2)}${local[local.length - 1]}@${domain}`;
  }
}
