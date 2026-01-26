-- CreateEnum
CREATE TYPE "CreditTransactionStatus" AS ENUM ('PENDING', 'SUCCESSFUL', 'FAILED');

-- CreateEnum
CREATE TYPE "PaymentTokenStatus" AS ENUM ('CREATED', 'PENDING', 'SUCCESSFUL', 'FAILED', 'DECLINED', 'EXPIRED', 'ERROR');

-- AlterTable
ALTER TABLE "credit_transaction" ADD COLUMN     "status" "CreditTransactionStatus" NOT NULL DEFAULT 'SUCCESSFUL';
ALTER TABLE "credit_transaction" ADD COLUMN     "paymentTokenId" TEXT;

-- CreateTable
CREATE TABLE "payment_token" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "PaymentTokenStatus" NOT NULL,
    "gatewayUid" TEXT,
    "gatewayToken" TEXT,
    "rawPayload" JSONB,
    "amountCents" INTEGER NOT NULL,
    "currency" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payment_token_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "credit_transaction_paymentTokenId_key" ON "credit_transaction"("paymentTokenId");

-- CreateIndex
CREATE INDEX "payment_token_userId_createdAt_idx" ON "payment_token"("userId", "createdAt" DESC);

-- AddForeignKey
ALTER TABLE "credit_transaction" ADD CONSTRAINT "credit_transaction_paymentTokenId_fkey" FOREIGN KEY ("paymentTokenId") REFERENCES "payment_token"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_token" ADD CONSTRAINT "payment_token_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
