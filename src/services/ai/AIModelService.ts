import {
  CanalTransaction,
  Devise,
  TypeAppareil,
  TypeCompte,
  TypeReseau,
  TypeTransaction,
} from "@prisma/client";

export type AnalyzeTransactionInput = {
  userId: string;
  typeCompte: TypeCompte;
  montantMoyenClient: number;

  typeTransaction: TypeTransaction;
  canalTransaction: CanalTransaction;
  amount: number;
  devise: Devise;
  paysDestination?: string | null;
  villeOrigine?: string | null;
  villeDestination?: string | null;
  transactionInternationale: boolean;

  latitude: number;
  longitude: number;

  typeAppareil: TypeAppareil;
  typeReseau: TypeReseau;
  nouvelAppareil: boolean;
  nouvelleLocalisation: boolean;

  nbTransactions1h: number;
  nbTransactions24h: number;
  ratioEcartMontant: number;
};

export type AIAnalyzeResult = {
  riskScore: number;
  reasons: string[];
  aiResponseTimeMs: number;
};

export interface AIModelService {
  analyze(transaction: AnalyzeTransactionInput): Promise<AIAnalyzeResult>;
}