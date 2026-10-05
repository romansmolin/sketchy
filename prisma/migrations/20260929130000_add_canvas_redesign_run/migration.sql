-- Canvas AI redesign runs (idempotent paid AI operation per client requestId).
CREATE TABLE "canvas_redesign_run" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "status" "GenerationStatus" NOT NULL,
    "instruction" TEXT,
    "costCredits" INTEGER NOT NULL,
    "variants" JSONB,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "canvas_redesign_run_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "canvas_redesign_run_userId_requestId_key" ON "canvas_redesign_run"("userId", "requestId");
CREATE INDEX "canvas_redesign_run_projectId_idx" ON "canvas_redesign_run"("projectId");

ALTER TABLE "canvas_redesign_run" ADD CONSTRAINT "canvas_redesign_run_projectId_fkey"
    FOREIGN KEY ("projectId") REFERENCES "edit_project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
