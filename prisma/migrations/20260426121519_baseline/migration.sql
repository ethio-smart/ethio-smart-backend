/*
  Warnings:

  - Made the column `entityType` on table `Notification` required. This step will fail if there are existing NULL values in that column.
  - Made the column `entityId` on table `Notification` required. This step will fail if there are existing NULL values in that column.
  - Made the column `data` on table `Notification` required. This step will fail if there are existing NULL values in that column.
  - Made the column `chapaRef` on table `Payment` required. This step will fail if there are existing NULL values in that column.
  - Made the column `location` on table `Tasker` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE "Notification" ALTER COLUMN "entityType" SET NOT NULL,
ALTER COLUMN "entityId" SET NOT NULL,
ALTER COLUMN "data" SET NOT NULL;

-- AlterTable
ALTER TABLE "Payment" ALTER COLUMN "chapaRef" SET NOT NULL;

-- AlterTable
ALTER TABLE "Tasker" ALTER COLUMN "location" SET NOT NULL;
