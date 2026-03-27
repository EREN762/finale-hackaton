-- CreateEnum
CREATE TYPE "TransactionStatus" AS ENUM ('OK', 'VERIFY', 'BLOCK');

-- CreateEnum
CREATE TYPE "SegmentClient" AS ENUM ('PARTICULIER', 'PME', 'ENTREPRISE', 'VIP');

-- CreateEnum
CREATE TYPE "TypeCompte" AS ENUM ('CLASSIQUE', 'PREMIUM', 'BUSINESS');

-- CreateEnum
CREATE TYPE "TypeTransaction" AS ENUM ('TRANSFERT', 'RETRAIT', 'DEPOT', 'PAIEMENT');

-- CreateEnum
CREATE TYPE "CanalTransaction" AS ENUM ('MOBILE', 'USSD', 'WEB', 'POS', 'GAB', 'AGENCE');

-- CreateEnum
CREATE TYPE "Devise" AS ENUM ('CDF', 'USD');

-- CreateEnum
CREATE TYPE "TypeAppareil" AS ENUM ('ANDROID', 'IOS', 'WEB', 'FEATURE_PHONE');

-- CreateEnum
CREATE TYPE "TypeReseau" AS ENUM ('G2', 'G3', 'G4', 'WIFI');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "name" TEXT,
    "segmentClient" "SegmentClient" NOT NULL,
    "typeCompte" "TypeCompte" NOT NULL,
    "montantMoyen" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Transaction" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "segmentClient" "SegmentClient" NOT NULL,
    "typeCompte" "TypeCompte" NOT NULL,
    "montantMoyenClient" DOUBLE PRECISION NOT NULL,
    "typeTransaction" "TypeTransaction" NOT NULL,
    "canalTransaction" "CanalTransaction" NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "devise" "Devise" NOT NULL,
    "paysDestination" TEXT,
    "villeOrigine" TEXT,
    "villeDestination" TEXT,
    "transactionInternationale" BOOLEAN NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "typeAppareil" "TypeAppareil" NOT NULL,
    "typeReseau" "TypeReseau" NOT NULL,
    "nouvelAppareil" BOOLEAN NOT NULL,
    "nouvelleLocalisation" BOOLEAN NOT NULL,
    "nbTransactions1h" INTEGER NOT NULL,
    "nbTransactions24h" INTEGER NOT NULL,
    "ratioEcartMontant" DOUBLE PRECISION NOT NULL,
    "riskScore" INTEGER NOT NULL,
    "status" "TransactionStatus" NOT NULL,
    "reasons" JSONB NOT NULL,
    "requiresManualReview" BOOLEAN NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Transaction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Transaction_userId_idx" ON "Transaction"("userId");

-- CreateIndex
CREATE INDEX "Transaction_status_idx" ON "Transaction"("status");

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
