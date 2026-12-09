ALTER TABLE "Business"
ADD COLUMN "chsBusinessId" TEXT,
ADD COLUMN "externalSource" TEXT DEFAULT 'CHS';

CREATE UNIQUE INDEX "Business_chsBusinessId_key" ON "Business"("chsBusinessId");
