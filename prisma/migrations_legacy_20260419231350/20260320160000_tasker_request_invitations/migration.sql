-- CreateTable
CREATE TABLE "TaskerRequestInvitation" (
    "id" TEXT NOT NULL,
    "serviceRequestId" TEXT NOT NULL,
    "taskerId" TEXT NOT NULL,
    "status" "RequestStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TaskerRequestInvitation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TaskerRequestInvitation_serviceRequestId_taskerId_key" ON "TaskerRequestInvitation"("serviceRequestId","taskerId");

-- AddForeignKey
ALTER TABLE "TaskerRequestInvitation" ADD CONSTRAINT "TaskerRequestInvitation_serviceRequestId_fkey" FOREIGN KEY ("serviceRequestId") REFERENCES "ServiceRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskerRequestInvitation" ADD CONSTRAINT "TaskerRequestInvitation_taskerId_fkey" FOREIGN KEY ("taskerId") REFERENCES "Tasker"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

