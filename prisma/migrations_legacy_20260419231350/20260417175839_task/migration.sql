/*
  Warnings:

  - You are about to drop the column `decisionNote` on the `TaskCompletion` table. All the data in the column will be lost.
  - You are about to drop the column `requesterId` on the `TaskCompletion` table. All the data in the column will be lost.
  - You are about to drop the column `reviewedAt` on the `TaskCompletion` table. All the data in the column will be lost.
  - You are about to drop the column `serviceRequestId` on the `TaskCompletion` table. All the data in the column will be lost.
  - You are about to drop the column `submittedAt` on the `TaskCompletion` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "TaskCompletion" DROP CONSTRAINT "TaskCompletion_requesterId_fkey";

-- DropForeignKey
ALTER TABLE "TaskCompletion" DROP CONSTRAINT "TaskCompletion_serviceRequestId_fkey";

-- DropIndex
DROP INDEX "TaskCompletion_requesterId_status_idx";

-- DropIndex
DROP INDEX "TaskCompletion_serviceRequestId_idx";

-- AlterTable
ALTER TABLE "TaskCompletion" DROP COLUMN "decisionNote",
DROP COLUMN "requesterId",
DROP COLUMN "reviewedAt",
DROP COLUMN "serviceRequestId",
DROP COLUMN "submittedAt";
