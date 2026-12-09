ALTER TABLE "GameConfig"
ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;

ALTER TABLE "GameSession"
ADD COLUMN "campaignId" UUID,
ADD COLUMN "businessId" UUID,
ADD COLUMN "configVersion" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN "attributionSource" TEXT,
ADD COLUMN "qrCodeId" UUID,
ADD COLUMN "attemptNumber" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN "rewardStatus" TEXT DEFAULT 'none';

CREATE INDEX "GameSession_campaignId_idx" ON "GameSession"("campaignId");
CREATE INDEX "GameSession_businessId_idx" ON "GameSession"("businessId");

ALTER TABLE "GameSession"
ADD CONSTRAINT "GameSession_campaignId_fkey"
FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "GameSession"
ADD CONSTRAINT "GameSession_businessId_fkey"
FOREIGN KEY ("businessId") REFERENCES "Business"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "GameSession"
ADD CONSTRAINT "GameSession_qrCodeId_fkey"
FOREIGN KEY ("qrCodeId") REFERENCES "QLink"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
