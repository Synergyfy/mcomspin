ALTER TABLE "Reward"
ADD COLUMN "createdByBusinessId" UUID;

CREATE INDEX "Reward_createdByBusinessId_idx" ON "Reward"("createdByBusinessId");

ALTER TABLE "Reward"
ADD CONSTRAINT "Reward_createdByBusinessId_fkey"
FOREIGN KEY ("createdByBusinessId") REFERENCES "Business"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

UPDATE "Reward" AS r
SET "createdByBusinessId" = inv."businessId"
FROM (
  SELECT DISTINCT ON ("rewardId") "rewardId", "businessId"
  FROM "RewardInventory"
  ORDER BY "rewardId", "createdAt" ASC
) AS inv
WHERE r."id" = inv."rewardId";
