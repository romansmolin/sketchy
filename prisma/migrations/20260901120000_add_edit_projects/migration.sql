-- Chat photo editor: projects + version chains, credit link.
CREATE TABLE "edit_project" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "edit_project_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "edit_project_userId_updatedAt_idx" ON "edit_project"("userId", "updatedAt" DESC);

ALTER TABLE "edit_project" ADD CONSTRAINT "edit_project_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "edit_version" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "parentVersionId" TEXT,
    "prompt" TEXT,
    "status" "GenerationStatus" NOT NULL,
    "imageUrl" TEXT,
    "errorMessage" TEXT,
    "costCredits" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "edit_version_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "edit_version_projectId_createdAt_idx" ON "edit_version"("projectId", "createdAt");

ALTER TABLE "edit_version" ADD CONSTRAINT "edit_version_projectId_fkey"
    FOREIGN KEY ("projectId") REFERENCES "edit_project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "edit_version" ADD CONSTRAINT "edit_version_parentVersionId_fkey"
    FOREIGN KEY ("parentVersionId") REFERENCES "edit_version"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "credit_transaction" ADD COLUMN "editVersionId" TEXT;

CREATE UNIQUE INDEX "credit_transaction_editVersionId_key" ON "credit_transaction"("editVersionId");

ALTER TABLE "credit_transaction" ADD CONSTRAINT "credit_transaction_editVersionId_fkey"
    FOREIGN KEY ("editVersionId") REFERENCES "edit_version"("id") ON DELETE SET NULL ON UPDATE CASCADE;
