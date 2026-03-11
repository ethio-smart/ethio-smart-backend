/*
  Warnings:

  - You are about to drop the column `resumeUrl` on the `Tasker` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Tasker" DROP COLUMN "resumeUrl",
ADD COLUMN     "aiResume" TEXT,
ADD COLUMN     "embedding" vector(384);
