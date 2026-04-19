/*
  Warnings:

  - You are about to drop the column `resolved` on the `Dispute` table. All the data in the column will be lost.
  - You are about to drop the column `resolvedAt` on the `Dispute` table. All the data in the column will be lost.
  - Added the required column `againstUserId` to the `Dispute` table without a default value. This is not possible if the table is not empty.
  - Added the required column `description` to the `Dispute` table without a default value. This is not possible if the table is not empty.
  - Added the required column `raisedById` to the `Dispute` table without a default value. This is not possible if the table is not empty.
  - Added the required column `updatedAt` to the `Dispute` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "DisputeStatus" AS ENUM ('OPEN', 'UNDER_REVIEW', 'RESOLVED', 'REJECTED');

-- AlterTable
ALTER TABLE "Dispute" DROP COLUMN "resolved",
DROP COLUMN "resolvedAt",
ADD COLUMN     "againstUserId" TEXT NOT NULL,
ADD COLUMN     "description" TEXT NOT NULL,
ADD COLUMN     "raisedById" TEXT NOT NULL,
ADD COLUMN     "refundAmount" DOUBLE PRECISION,
ADD COLUMN     "resolutionNote" TEXT,
ADD COLUMN     "status" "DisputeStatus" NOT NULL DEFAULT 'OPEN',
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL;

-- AddForeignKey
ALTER TABLE "Dispute" ADD CONSTRAINT "Dispute_raisedById_fkey" FOREIGN KEY ("raisedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Dispute" ADD CONSTRAINT "Dispute_againstUserId_fkey" FOREIGN KEY ("againstUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
