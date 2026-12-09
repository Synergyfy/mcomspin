-- CreateEnum
CREATE TYPE "SupportTaskStatus" AS ENUM ('Open', 'Assigned', 'InProgress', 'Submitted', 'Approved', 'Rejected', 'Completed', 'Cancelled');

-- CreateEnum
CREATE TYPE "SupportTaskType" AS ENUM ('Onboarding', 'CampaignSetup', 'QrSetup', 'BannerDesign', 'Marketing', 'TechnicalSupport', 'CustomerEngagement', 'Other');

-- CreateEnum
CREATE TYPE "AssignmentStatus" AS ENUM ('Active', 'Inactive');

-- AlterEnum
ALTER TYPE "GameStatus" ADD VALUE 'Inactive';

-- AlterEnum
ALTER TYPE "RoleName" ADD VALUE 'AccountManager';

-- AlterTable
ALTER TABLE "Game" ADD COLUMN     "endAt" TIMESTAMP(3),
ADD COLUMN     "fallMode" TEXT NOT NULL DEFAULT 'random',
ADD COLUMN     "ledBy" TEXT NOT NULL DEFAULT 'Platform',
ADD COLUMN     "startAt" TIMESTAMP(3),
ADD COLUMN     "status" "GameStatus" NOT NULL DEFAULT 'Draft',
ADD COLUMN     "visualConfig" JSONB;

-- CreateTable
CREATE TABLE "GameBox" (
    "id" UUID NOT NULL,
    "gameId" UUID NOT NULL,
    "order" INTEGER NOT NULL,
    "label" TEXT NOT NULL DEFAULT 'Box',
    "weight" INTEGER NOT NULL DEFAULT 1,
    "rewardSource" TEXT NOT NULL DEFAULT 'Admin',
    "rewardId" UUID,
    "businessId" UUID,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GameBox_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GameLocationRule" (
    "id" UUID NOT NULL,
    "gameId" UUID NOT NULL,
    "scope" TEXT NOT NULL DEFAULT 'All',
    "cities" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GameLocationRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BusinessAssignment" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "agentId" UUID NOT NULL,
    "assignedBy" UUID,
    "status" "AssignmentStatus" NOT NULL DEFAULT 'Active',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BusinessAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupportTask" (
    "id" UUID NOT NULL,
    "businessId" UUID,
    "campaignId" UUID,
    "createdById" UUID,
    "assignedToId" UUID,
    "type" "SupportTaskType" NOT NULL DEFAULT 'Other',
    "status" "SupportTaskStatus" NOT NULL DEFAULT 'Open',
    "title" TEXT NOT NULL,
    "description" TEXT,
    "dueDate" TIMESTAMP(3),
    "approvedAt" TIMESTAMP(3),
    "approvedById" UUID,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SupportTask_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TaskSubmission" (
    "id" UUID NOT NULL,
    "taskId" UUID NOT NULL,
    "submittedById" UUID NOT NULL,
    "content" TEXT,
    "assetUrl" TEXT,
    "status" TEXT NOT NULL DEFAULT 'submitted',
    "reviewNotes" TEXT,
    "reviewedById" UUID,
    "reviewedAt" TIMESTAMP(3),
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TaskSubmission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CampaignIntegration" (
    "id" UUID NOT NULL,
    "campaignId" UUID NOT NULL,
    "fundOrDonateCampaignId" TEXT,
    "fundOrDonateStatus" TEXT,
    "mcomRewardConfig" JSONB,
    "mcomVcardConfig" JSONB,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CampaignIntegration_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GameBox_gameId_idx" ON "GameBox"("gameId");

-- CreateIndex
CREATE INDEX "GameBox_rewardId_idx" ON "GameBox"("rewardId");

-- CreateIndex
CREATE INDEX "GameBox_businessId_idx" ON "GameBox"("businessId");

-- CreateIndex
CREATE UNIQUE INDEX "GameBox_gameId_order_key" ON "GameBox"("gameId", "order");

-- CreateIndex
CREATE UNIQUE INDEX "GameLocationRule_gameId_key" ON "GameLocationRule"("gameId");

-- CreateIndex
CREATE INDEX "BusinessAssignment_businessId_idx" ON "BusinessAssignment"("businessId");

-- CreateIndex
CREATE INDEX "BusinessAssignment_agentId_idx" ON "BusinessAssignment"("agentId");

-- CreateIndex
CREATE UNIQUE INDEX "BusinessAssignment_businessId_agentId_key" ON "BusinessAssignment"("businessId", "agentId");

-- CreateIndex
CREATE INDEX "SupportTask_businessId_idx" ON "SupportTask"("businessId");

-- CreateIndex
CREATE INDEX "SupportTask_assignedToId_idx" ON "SupportTask"("assignedToId");

-- CreateIndex
CREATE INDEX "SupportTask_status_idx" ON "SupportTask"("status");

-- CreateIndex
CREATE INDEX "TaskSubmission_taskId_idx" ON "TaskSubmission"("taskId");

-- CreateIndex
CREATE INDEX "TaskSubmission_submittedById_idx" ON "TaskSubmission"("submittedById");

-- CreateIndex
CREATE UNIQUE INDEX "CampaignIntegration_campaignId_key" ON "CampaignIntegration"("campaignId");

-- CreateIndex
CREATE INDEX "Game_status_idx" ON "Game"("status");

-- AddForeignKey
ALTER TABLE "GameBox" ADD CONSTRAINT "GameBox_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameBox" ADD CONSTRAINT "GameBox_rewardId_fkey" FOREIGN KEY ("rewardId") REFERENCES "Reward"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameBox" ADD CONSTRAINT "GameBox_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameLocationRule" ADD CONSTRAINT "GameLocationRule_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BusinessAssignment" ADD CONSTRAINT "BusinessAssignment_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BusinessAssignment" ADD CONSTRAINT "BusinessAssignment_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BusinessAssignment" ADD CONSTRAINT "BusinessAssignment_assignedBy_fkey" FOREIGN KEY ("assignedBy") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupportTask" ADD CONSTRAINT "SupportTask_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupportTask" ADD CONSTRAINT "SupportTask_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupportTask" ADD CONSTRAINT "SupportTask_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupportTask" ADD CONSTRAINT "SupportTask_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskSubmission" ADD CONSTRAINT "TaskSubmission_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "SupportTask"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskSubmission" ADD CONSTRAINT "TaskSubmission_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignIntegration" ADD CONSTRAINT "CampaignIntegration_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
