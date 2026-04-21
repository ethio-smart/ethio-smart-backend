/*
  Warnings:

  - You are about to drop the column `resumeUrl` on the `Tasker` table. All the data in the column will be lost.

*/
-- AlterTableCREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS vector;


ALTER TABLE "Tasker" DROP COLUMN "resumeUrl",
ADD COLUMN     "aiResume" TEXT,
ADD COLUMN     "embedding" vector(384);
