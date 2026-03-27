import { PrismaClient } from "@prisma/client";

type LoginOrRegisterInput = {
  name?: string;
  email: string;
  phoneNumber: string;
};

export class AuthService {
  constructor(private readonly prisma: PrismaClient) {}

  async loginOrRegister(input: LoginOrRegisterInput) {
    const phoneNumber = input.phoneNumber.trim();
    const email = input.email.trim().toLowerCase();
    const name = input.name?.trim() || null;

    const existing = await this.prisma.user.findUnique({
      where: { phoneNumber },
    });

    if (existing) {
      if (existing.email !== email || (name && existing.name !== name)) {
        return this.prisma.user.update({
          where: { id: existing.id },
          data: {
            email,
            ...(name ? { name } : {}),
          },
        });
      }
      return existing;
    }

    return this.prisma.user.create({
      data: {
        name,
        email,
        phoneNumber,
      },
    });
  }
}
