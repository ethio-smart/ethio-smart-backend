-- AlterTable
ALTER TABLE "public"."Notification"
ADD COLUMN "entityType" TEXT,
ADD COLUMN "entityId" TEXT,
ADD COLUMN "data" JSONB;
