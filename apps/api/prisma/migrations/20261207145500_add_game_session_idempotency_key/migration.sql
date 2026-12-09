ALTER TABLE "GameSession"
ADD COLUMN "idempotencyKey" TEXT;

CREATE UNIQUE INDEX "GameSession_idempotencyKey_key" ON "GameSession"("idempotencyKey");
