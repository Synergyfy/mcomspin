ALTER TABLE "Game"
ADD COLUMN "businessTargetScope" TEXT NOT NULL DEFAULT 'All',
ADD COLUMN "targetBusinessId" UUID;

CREATE INDEX "Game_targetBusinessId_idx" ON "Game"("targetBusinessId");

ALTER TABLE "Game"
ADD CONSTRAINT "Game_targetBusinessId_fkey"
FOREIGN KEY ("targetBusinessId") REFERENCES "Business"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
