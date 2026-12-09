-- Prevent deleting rewards that are still configured in games.
ALTER TABLE "GameBox" DROP CONSTRAINT "GameBox_rewardId_fkey";
ALTER TABLE "GameBox"
  ADD CONSTRAINT "GameBox_rewardId_fkey"
  FOREIGN KEY ("rewardId") REFERENCES "Reward"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "BusinessGameParticipation" (
  "id" UUID NOT NULL,
  "gameId" UUID NOT NULL,
  "businessId" UUID NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'Pending',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "BusinessGameParticipation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BusinessGameReward" (
  "id" UUID NOT NULL,
  "participationId" UUID NOT NULL,
  "gameBoxId" UUID NOT NULL,
  "rewardId" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "BusinessGameReward_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "BusinessGameParticipation_gameId_businessId_key"
  ON "BusinessGameParticipation"("gameId", "businessId");
CREATE INDEX "BusinessGameParticipation_businessId_status_idx"
  ON "BusinessGameParticipation"("businessId", "status");
CREATE UNIQUE INDEX "BusinessGameReward_participationId_gameBoxId_key"
  ON "BusinessGameReward"("participationId", "gameBoxId");
CREATE INDEX "BusinessGameReward_rewardId_idx"
  ON "BusinessGameReward"("rewardId");

ALTER TABLE "BusinessGameParticipation"
  ADD CONSTRAINT "BusinessGameParticipation_gameId_fkey"
  FOREIGN KEY ("gameId") REFERENCES "Game"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BusinessGameParticipation"
  ADD CONSTRAINT "BusinessGameParticipation_businessId_fkey"
  FOREIGN KEY ("businessId") REFERENCES "Business"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BusinessGameReward"
  ADD CONSTRAINT "BusinessGameReward_participationId_fkey"
  FOREIGN KEY ("participationId") REFERENCES "BusinessGameParticipation"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BusinessGameReward"
  ADD CONSTRAINT "BusinessGameReward_gameBoxId_fkey"
  FOREIGN KEY ("gameBoxId") REFERENCES "GameBox"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BusinessGameReward"
  ADD CONSTRAINT "BusinessGameReward_rewardId_fkey"
  FOREIGN KEY ("rewardId") REFERENCES "Reward"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
