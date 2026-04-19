/*
  Warnings:

  - You are about to drop the column `schedule` on the `ServiceRequest` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "ServiceRequest" DROP COLUMN "schedule",
ADD COLUMN     "preferedDate" TIMESTAMP(3);
