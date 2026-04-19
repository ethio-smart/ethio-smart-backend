/*
  Warnings:

  - You are about to drop the column `tittle` on the `TaskerRequestInvitation` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "ServiceRequest" ADD COLUMN     "tittle" TEXT;

-- AlterTable
ALTER TABLE "TaskerRequestInvitation" DROP COLUMN "tittle";
