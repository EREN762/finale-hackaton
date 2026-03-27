"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthService = void 0;
class AuthService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async loginOrRegister(input) {
        const phoneNumber = input.phoneNumber.trim();
        const name = input.name?.trim() || null;
        const existing = await this.prisma.user.findUnique({
            where: { phoneNumber },
        });
        if (existing) {
            return existing;
        }
        return this.prisma.user.create({
            data: {
                name,
                phoneNumber,
            },
        });
    }
}
exports.AuthService = AuthService;
