"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UserService = void 0;
const client_1 = require("@prisma/client");
const fx_1 = require("../config/fx");
class UserService {
    constructor(prisma, geoService) {
        this.prisma = prisma;
        this.geoService = geoService;
    }
    async seedDemoUsers() {
        const demoUsers = [
            {
                name: "Etudiant RDC",
                phoneNumber: "+243810000001",
                typeCompte: client_1.TypeCompte.ETUDIANT,
                riskScore: 15,
                montantMoyenCDF: 120000,
                montantMoyenUSD: 55,
                pays: "Republique Democratique du Congo",
                ville: "Kinshasa",
            },
            {
                name: "Commercant Kinshasa",
                phoneNumber: "+243810000002",
                typeCompte: client_1.TypeCompte.CLASSIQUE,
                riskScore: 20,
                montantMoyenCDF: 350000,
                montantMoyenUSD: 159,
                pays: "Republique Democratique du Congo",
                ville: "Kinshasa",
            },
            {
                name: "Client VIP Rawbank",
                phoneNumber: "+33142000003",
                typeCompte: client_1.TypeCompte.PREMIUM,
                riskScore: 35,
                montantMoyenCDF: 1800000,
                montantMoyenUSD: 818,
                pays: "Republique Democratique du Congo",
                ville: "Lubumbashi",
            },
            {
                name: "Entreprise B2B",
                phoneNumber: "+971501234567",
                typeCompte: client_1.TypeCompte.BUSINESS,
                riskScore: 40,
                montantMoyenCDF: 7500000,
                montantMoyenUSD: 3409,
                pays: "Republique Democratique du Congo",
                ville: "Kinshasa",
            },
            {
                name: "Consultant Goma",
                phoneNumber: "+212612345678",
                typeCompte: client_1.TypeCompte.CLASSIQUE,
                riskScore: 22,
                montantMoyenCDF: 260000,
                montantMoyenUSD: 118,
                pays: "Republique Democratique du Congo",
                ville: "Goma",
            },
            {
                name: "Manager Bukavu",
                phoneNumber: "+242061234567",
                typeCompte: client_1.TypeCompte.PREMIUM,
                riskScore: 30,
                montantMoyenCDF: 2200000,
                montantMoyenUSD: 1000,
                pays: "Republique Democratique du Congo",
                ville: "Bukavu",
            },
            {
                name: "Societe Import Export",
                phoneNumber: "+243990000777",
                typeCompte: client_1.TypeCompte.BUSINESS,
                riskScore: 45,
                montantMoyenCDF: 9500000,
                montantMoyenUSD: 4318,
                pays: "Republique Democratique du Congo",
                ville: "Matadi",
            },
        ];
        for (const row of demoUsers) {
            (0, fx_1.assertMontantsMoyensCoherentsAvecTaux)(row.montantMoyenCDF, row.montantMoyenUSD);
        }
        const users = [];
        for (const u of demoUsers) {
            const user = await this.prisma.user.upsert({
                where: { phoneNumber: u.phoneNumber },
                update: {
                    name: u.name,
                    typeCompte: u.typeCompte,
                    riskScore: u.riskScore,
                    montantMoyenCDF: u.montantMoyenCDF,
                    montantMoyenUSD: u.montantMoyenUSD,
                    pays: u.pays,
                    ville: u.ville,
                },
                create: {
                    name: u.name,
                    phoneNumber: u.phoneNumber,
                    typeCompte: u.typeCompte,
                    riskScore: u.riskScore,
                    montantMoyenCDF: u.montantMoyenCDF,
                    montantMoyenUSD: u.montantMoyenUSD,
                    pays: u.pays,
                    ville: u.ville,
                },
            });
            users.push(user);
        }
        for (const user of users) {
            await this.createDemoTransaction(user.id, 80, client_1.TransactionStatus.OK, false);
            await this.createDemoTransaction(user.id, 500, client_1.TransactionStatus.VERIFY, false);
            await this.createDemoTransaction(user.id, 3500, client_1.TransactionStatus.BLOCK, true);
        }
        return users.map((u) => ({
            id: u.id,
            name: u.name,
            phoneNumber: u.phoneNumber,
            accountType: u.typeCompte,
            riskScore: u.riskScore,
        }));
    }
    async createDemoTransaction(userId, amount, status, isFraud) {
        const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
        await this.prisma.transaction.create({
            data: {
                userId,
                typeCompte: user.typeCompte,
                montantMoyenClient: user.montantMoyenUSD || 100,
                typeTransaction: client_1.TypeTransaction.TRANSFERT,
                canalTransaction: client_1.CanalTransaction.MOBILE,
                amount,
                devise: client_1.Devise.USD,
                paysDestination: user.pays,
                villeOrigine: user.ville,
                villeDestination: user.ville,
                transactionInternationale: isFraud,
                latitude: user.latitude ?? -4.325,
                longitude: user.longitude ?? 15.322,
                typeAppareil: client_1.TypeAppareil.ANDROID,
                typeReseau: client_1.TypeReseau.G4,
                nouvelAppareil: isFraud,
                nouvelleLocalisation: isFraud,
                nbTransactions1h: isFraud ? 8 : 1,
                nbTransactions24h: isFraud ? 20 : 3,
                ratioEcartMontant: isFraud ? 3.2 : 1.1,
                riskScore: isFraud ? 90 : status === client_1.TransactionStatus.VERIFY ? 55 : 25,
                status,
                reasons: isFraud
                    ? ["Simulation fraude", "Montant anormal", "Nouvelle localisation"]
                    : status === client_1.TransactionStatus.VERIFY
                        ? ["Simulation suspecte", "Analyse manuelle recommandée"]
                        : ["Simulation normale"],
                requiresManualReview: status === client_1.TransactionStatus.VERIFY,
            },
        });
    }
}
exports.UserService = UserService;
