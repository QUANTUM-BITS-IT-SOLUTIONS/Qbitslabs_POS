-- AlterTable
ALTER TABLE "Sale" ADD COLUMN "clientRef" TEXT,
ADD COLUMN "discountReason" TEXT;

-- AlterTable
ALTER TABLE "SaleItem" ADD COLUMN "weight" DECIMAL(12,3),
ADD COLUMN "discountReason" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Sale_clientRef_key" ON "Sale"("clientRef");
