import {
  CanalTransaction,
  Devise,
  PrismaClient,
  TransactionStatus,
  TypeCompte,
  TypeAppareil,
  TypeReseau,
  TypeTransaction,
} from "@prisma/client";
import { GeoService } from "./GeoService";
import { assertMontantsMoyensCoherentsAvecTaux } from "../config/fx";

export class UserService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly geoService: GeoService,
  ) {}

  async seedDemoUsers() {
    const demoUsers = [
      {
        name: "Etudiant RDC",
        email: "etudiant.rdc@example.com",
        phoneNumber: "+243810000001",
        typeCompte: TypeCompte.ETUDIANT,
        riskScore: 15,
        montantMoyenCDF: 120000,
        montantMoyenUSD: 55,
        pays: "Republique Democratique du Congo",
        ville: "Kinshasa",
      },
      {
        name: "Commercant Kinshasa",
        email: "commercant.kin@example.com",
        phoneNumber: "+243810000002",
        typeCompte: TypeCompte.CLASSIQUE,
        riskScore: 20,
        montantMoyenCDF: 350000,
        montantMoyenUSD: 159,
        pays: "Republique Democratique du Congo",
        ville: "Kinshasa",
      },
      {
        name: "Client VIP Rawbank",
        email: "erenjager10007@gmail.com",
        phoneNumber: "+33142000003",
        typeCompte: TypeCompte.PREMIUM,
        riskScore: 35,
        montantMoyenCDF: 1800000,
        montantMoyenUSD: 818,
        pays: "Republique Democratique du Congo",
        ville: "Lubumbashi",
      },
      {
        name: "Entreprise B2B",
        email: "b2b@example.com",
        phoneNumber: "+971501234567",
        typeCompte: TypeCompte.BUSINESS,
        riskScore: 40,
        montantMoyenCDF: 7500000,
        montantMoyenUSD: 3409,
        pays: "Republique Democratique du Congo",
        ville: "Kinshasa",
      },
      {
        name: "Consultant Goma",
        email: "consultant.goma@example.com",
        phoneNumber: "+212612345678",
        typeCompte: TypeCompte.CLASSIQUE,
        riskScore: 22,
        montantMoyenCDF: 260000,
        montantMoyenUSD: 118,
        pays: "Republique Democratique du Congo",
        ville: "Goma",
      },
      {
        name: "Manager Bukavu",
        email: "erenjager10007@gmail.com",
        phoneNumber: "+242061234567",
        typeCompte: TypeCompte.PREMIUM,
        riskScore: 30,
        montantMoyenCDF: 2200000,
        montantMoyenUSD: 1000,
        pays: "Republique Democratique du Congo",
        ville: "Bukavu",
      },
      {
        name: "Societe Import Export",
        email: "import.export@example.com",
        phoneNumber: "+243990000777",
        typeCompte: TypeCompte.BUSINESS,
        riskScore: 45,
        montantMoyenCDF: 9500000,
        montantMoyenUSD: 4318,
        pays: "Republique Democratique du Congo",
        ville: "Matadi",
      },
    ];

    for (const row of demoUsers) {
      assertMontantsMoyensCoherentsAvecTaux(row.montantMoyenCDF, row.montantMoyenUSD);
    }

    const users = [];
    for (const u of demoUsers) {
      const user = await this.prisma.user.upsert({
        where: { phoneNumber: u.phoneNumber },
        update: {
          name: u.name,
          email: u.email,
          typeCompte: u.typeCompte,
          riskScore: u.riskScore,
          montantMoyenCDF: u.montantMoyenCDF,
          montantMoyenUSD: u.montantMoyenUSD,
          pays: u.pays,
          ville: u.ville,
        },
        create: {
          name: u.name,
          email: u.email,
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
      await this.createDemoTransaction(user.id, 80, TransactionStatus.OK, false);
      await this.createDemoTransaction(user.id, 500, TransactionStatus.VERIFY, false);
      await this.createDemoTransaction(user.id, 3500, TransactionStatus.BLOCK, true);
    }

    return users.map((u) => ({
      id: u.id,
      name: u.name,
      phoneNumber: u.phoneNumber,
      accountType: u.typeCompte,
      riskScore: u.riskScore,
    }));
  }

  private async createDemoTransaction(
    userId: string,
    amount: number,
    status: TransactionStatus,
    isFraud: boolean,
  ) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    await this.prisma.transaction.create({
      data: {
        userId,
        typeCompte: user.typeCompte,
        montantMoyenClient: user.montantMoyenUSD || 100,
        typeTransaction: TypeTransaction.TRANSFERT,
        canalTransaction: CanalTransaction.MOBILE,
        amount,
        devise: Devise.USD,
        paysDestination: user.pays,
        villeOrigine: user.ville,
        villeDestination: user.ville,
        transactionInternationale: isFraud,
        latitude: user.latitude ?? -4.325,
        longitude: user.longitude ?? 15.322,
        typeAppareil: TypeAppareil.ANDROID,
        typeReseau: TypeReseau.G4,
        nouvelAppareil: isFraud,
        nouvelleLocalisation: isFraud,
        nbTransactions1h: isFraud ? 8 : 1,
        nbTransactions24h: isFraud ? 20 : 3,
        ratioEcartMontant: isFraud ? 3.2 : 1.1,
        riskScore: isFraud ? 90 : status === TransactionStatus.VERIFY ? 55 : 25,
        status,
        reasons: isFraud
          ? ["Simulation fraude", "Montant anormal", "Nouvelle localisation"]
          : status === TransactionStatus.VERIFY
            ? ["Simulation suspecte", "Analyse manuelle recommandée"]
            : ["Simulation normale"],
        requiresManualReview: status === TransactionStatus.VERIFY,
      },
    });
  }
}