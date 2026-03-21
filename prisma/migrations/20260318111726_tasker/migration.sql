/*
  Warnings:

  - You are about to drop the column `cbeAccount` on the `Tasker` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Tasker" DROP COLUMN "cbeAccount",
ADD COLUMN     "bankAccountNumber" TEXT,
ADD COLUMN     "bankName" TEXT,
ADD COLUMN     "certifications" TEXT[],
ADD COLUMN     "nationalIdNumber" TEXT,
ADD COLUMN     "proposalVideoUrl" TEXT;
