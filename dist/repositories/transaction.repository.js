"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TransactionRepository = void 0;
class TransactionRepository {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async create(data) {
        return this.prisma.transaction.create({ data });
    }
    buildWhere(query) {
        return {
            ...(query.status ? { status: query.status } : {}),
            ...(query.userId ? { userId: query.userId } : {}),
        };
    }
    async findAll() {
        return this.prisma.transaction.findMany({
            orderBy: { timestamp: "desc" },
        });
    }
    async findPage(query) {
        return this.prisma.transaction.findMany({
            where: this.buildWhere(query),
            orderBy: { timestamp: "desc" },
            skip: query.skip,
            take: query.take,
        });
    }
    async count(query) {
        return this.prisma.transaction.count({
            where: this.buildWhere(query),
        });
    }
    async findById(id) {
        return this.prisma.transaction.findUnique({ where: { id } });
    }
}
exports.TransactionRepository = TransactionRepository;
