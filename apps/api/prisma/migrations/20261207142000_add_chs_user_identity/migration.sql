ALTER TABLE "User"
ADD COLUMN "chsId" TEXT,
ADD COLUMN "externalSource" TEXT DEFAULT 'CHS';

CREATE UNIQUE INDEX "User_chsId_key" ON "User"("chsId");
