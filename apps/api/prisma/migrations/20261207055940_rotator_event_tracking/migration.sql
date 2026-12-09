-- CreateEnum
CREATE TYPE "RotatorEventType" AS ENUM ('Impression', 'Click', 'Lead', 'Sale');

-- CreateTable
CREATE TABLE "RotatorEvent" (
    "id" UUID NOT NULL,
    "rotatorId" UUID NOT NULL,
    "itemId" UUID,
    "qlinkId" UUID,
    "campaignId" UUID,
    "businessId" UUID,
    "eventType" "RotatorEventType" NOT NULL,
    "sessionId" TEXT,
    "customerId" UUID,
    "value" DECIMAL(12,2),
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RotatorEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RotatorEvent_rotatorId_eventType_idx" ON "RotatorEvent"("rotatorId", "eventType");

-- CreateIndex
CREATE INDEX "RotatorEvent_itemId_idx" ON "RotatorEvent"("itemId");

-- CreateIndex
CREATE INDEX "RotatorEvent_qlinkId_idx" ON "RotatorEvent"("qlinkId");

-- CreateIndex
CREATE INDEX "RotatorEvent_campaignId_idx" ON "RotatorEvent"("campaignId");

-- CreateIndex
CREATE INDEX "RotatorEvent_businessId_idx" ON "RotatorEvent"("businessId");

-- CreateIndex
CREATE INDEX "RotatorEvent_createdAt_idx" ON "RotatorEvent"("createdAt");

-- AddForeignKey
ALTER TABLE "RotatorEvent" ADD CONSTRAINT "RotatorEvent_rotatorId_fkey" FOREIGN KEY ("rotatorId") REFERENCES "Rotator"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RotatorEvent" ADD CONSTRAINT "RotatorEvent_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "RotatorItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RotatorEvent" ADD CONSTRAINT "RotatorEvent_qlinkId_fkey" FOREIGN KEY ("qlinkId") REFERENCES "QLink"("id") ON DELETE SET NULL ON UPDATE CASCADE;
