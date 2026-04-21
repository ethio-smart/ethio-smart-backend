-- CreateEnum
CREATE TYPE "TaskCompletionStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED');

-- CreateTable
CREATE TABLE "TaskCompletion" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "serviceRequestId" TEXT NOT NULL,
    "requesterId" TEXT NOT NULL,
    "taskerId" TEXT NOT NULL,
    "payoutId" TEXT,
    "status" "TaskCompletionStatus" NOT NULL DEFAULT 'PENDING',
    "completionNote" TEXT,
    "decisionNote" TEXT,
    "dynamicData" JSONB,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TaskCompletion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TaskCompletion_payoutId_key" ON "TaskCompletion"("payoutId");

-- CreateIndex
CREATE INDEX "TaskCompletion_taskerId_status_idx" ON "TaskCompletion"("taskerId", "status");

-- CreateIndex
CREATE INDEX "TaskCompletion_requesterId_status_idx" ON "TaskCompletion"("requesterId", "status");

-- CreateIndex
CREATE INDEX "TaskCompletion_bookingId_idx" ON "TaskCompletion"("bookingId");

-- CreateIndex
CREATE INDEX "TaskCompletion_serviceRequestId_idx" ON "TaskCompletion"("serviceRequestId");

-- AddForeignKey
ALTER TABLE "TaskCompletion" ADD CONSTRAINT "TaskCompletion_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskCompletion" ADD CONSTRAINT "TaskCompletion_serviceRequestId_fkey" FOREIGN KEY ("serviceRequestId") REFERENCES "ServiceRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskCompletion" ADD CONSTRAINT "TaskCompletion_requesterId_fkey" FOREIGN KEY ("requesterId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskCompletion" ADD CONSTRAINT "TaskCompletion_taskerId_fkey" FOREIGN KEY ("taskerId") REFERENCES "Tasker"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskCompletion" ADD CONSTRAINT "TaskCompletion_payoutId_fkey" FOREIGN KEY ("payoutId") REFERENCES "Payout"("id") ON DELETE SET NULL ON UPDATE CASCADE;
