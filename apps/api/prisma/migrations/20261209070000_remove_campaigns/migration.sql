-- AlterEnum
BEGIN;
CREATE TYPE "QLinkType_new" AS ENUM ('Product', 'Event', 'Business', 'Storefront');
ALTER TABLE "QLink" ALTER COLUMN "type" TYPE "QLinkType_new" USING ("type"::text::"QLinkType_new");
ALTER TYPE "QLinkType" RENAME TO "QLinkType_old";
ALTER TYPE "QLinkType_new" RENAME TO "QLinkType";
DROP TYPE "public"."QLinkType_old";
COMMIT;

-- AlterEnum
BEGIN;
CREATE TYPE "SupportTaskType_new" AS ENUM ('Onboarding', 'QrSetup', 'BannerDesign', 'Marketing', 'TechnicalSupport', 'CustomerEngagement', 'Other');
ALTER TABLE "public"."SupportTask" ALTER COLUMN "type" DROP DEFAULT;
ALTER TABLE "SupportTask" ALTER COLUMN "type" TYPE "SupportTaskType_new" USING ("type"::text::"SupportTaskType_new");
ALTER TYPE "SupportTaskType" RENAME TO "SupportTaskType_old";
ALTER TYPE "SupportTaskType_new" RENAME TO "SupportTaskType";
DROP TYPE "public"."SupportTaskType_old";
ALTER TABLE "SupportTask" ALTER COLUMN "type" SET DEFAULT 'Other';
COMMIT;

-- DropForeignKey
ALTER TABLE "CampaignBusiness" DROP CONSTRAINT "CampaignBusiness_businessId_fkey";

-- DropForeignKey
ALTER TABLE "CampaignBusiness" DROP CONSTRAINT "CampaignBusiness_campaignId_fkey";

-- DropForeignKey
ALTER TABLE "CampaignIntegration" DROP CONSTRAINT "CampaignIntegration_campaignId_fkey";

-- DropForeignKey
ALTER TABLE "CampaignReward" DROP CONSTRAINT "CampaignReward_campaignId_fkey";

-- DropForeignKey
ALTER TABLE "CampaignTarget" DROP CONSTRAINT "CampaignTarget_boroughId_fkey";

-- DropForeignKey
ALTER TABLE "CampaignTarget" DROP CONSTRAINT "CampaignTarget_campaignId_fkey";

-- DropForeignKey
ALTER TABLE "GameCampaign" DROP CONSTRAINT "GameCampaign_campaignId_fkey";

-- DropForeignKey
ALTER TABLE "GameCampaign" DROP CONSTRAINT "GameCampaign_gameId_fkey";

-- DropForeignKey
ALTER TABLE "GameSession" DROP CONSTRAINT "GameSession_campaignId_fkey";

-- DropForeignKey
ALTER TABLE "Promotion" DROP CONSTRAINT "Promotion_campaignId_fkey";

-- DropForeignKey
ALTER TABLE "QLinkCampaign" DROP CONSTRAINT "QLinkCampaign_campaignId_fkey";

-- DropForeignKey
ALTER TABLE "QLinkCampaign" DROP CONSTRAINT "QLinkCampaign_qlinkId_fkey";

-- DropForeignKey
ALTER TABLE "Rotator" DROP CONSTRAINT "Rotator_campaignId_fkey";

-- DropForeignKey
ALTER TABLE "RotatorEvent" DROP CONSTRAINT "RotatorEvent_itemId_fkey";

-- DropForeignKey
ALTER TABLE "RotatorEvent" DROP CONSTRAINT "RotatorEvent_qlinkId_fkey";

-- DropForeignKey
ALTER TABLE "RotatorEvent" DROP CONSTRAINT "RotatorEvent_rotatorId_fkey";

-- DropForeignKey
ALTER TABLE "RotatorItem" DROP CONSTRAINT "RotatorItem_productId_fkey";

-- DropForeignKey
ALTER TABLE "RotatorItem" DROP CONSTRAINT "RotatorItem_promotionId_fkey";

-- DropForeignKey
ALTER TABLE "RotatorItem" DROP CONSTRAINT "RotatorItem_rotatorId_fkey";

-- DropForeignKey
ALTER TABLE "RotatorItem" DROP CONSTRAINT "RotatorItem_serviceId_fkey";

-- DropForeignKey
ALTER TABLE "SharedCampaign" DROP CONSTRAINT "SharedCampaign_campaignId_fkey";

-- DropForeignKey
ALTER TABLE "SharedCampaign" DROP CONSTRAINT "SharedCampaign_partnershipId_fkey";

-- DropForeignKey
ALTER TABLE "SupportTask" DROP CONSTRAINT "SupportTask_campaignId_fkey";

-- DropIndex
DROP INDEX "GameSession_campaignId_idx";

-- DropIndex
DROP INDEX "Promotion_campaignId_idx";

-- AlterTable
ALTER TABLE "GameSession" DROP COLUMN "campaignId";

-- AlterTable
ALTER TABLE "Promotion" DROP COLUMN "campaignId";

-- AlterTable
ALTER TABLE "SubscriptionPlan" DROP COLUMN "maxCampaigns";

-- AlterTable
ALTER TABLE "SupportTask" DROP COLUMN "campaignId";

-- DropTable
DROP TABLE "Campaign";

-- DropTable
DROP TABLE "CampaignBusiness";

-- DropTable
DROP TABLE "CampaignIntegration";

-- DropTable
DROP TABLE "CampaignReward";

-- DropTable
DROP TABLE "CampaignTarget";

-- DropTable
DROP TABLE "GameCampaign";

-- DropTable
DROP TABLE "QLinkCampaign";

-- DropTable
DROP TABLE "Rotator";

-- DropTable
DROP TABLE "RotatorEvent";

-- DropTable
DROP TABLE "RotatorItem";

-- DropTable
DROP TABLE "SharedCampaign";

-- DropEnum
DROP TYPE "CampaignStatus";

-- DropEnum
DROP TYPE "CampaignType";

-- DropEnum
DROP TYPE "RotatorEventType";

