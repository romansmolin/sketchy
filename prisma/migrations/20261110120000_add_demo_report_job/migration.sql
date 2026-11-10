-- Admin demo report jobs (PDF rendered in the background, client polls for the result).
CREATE TABLE "demo_report_job" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "GenerationStatus" NOT NULL,
    "fileBase64" TEXT,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "demo_report_job_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "demo_report_job_userId_idx" ON "demo_report_job"("userId");
