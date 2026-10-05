-- Multi-canvas projects: edit_project_canvas becomes one-to-many.
-- Existing rows keep their document and become the project's primary canvas (position 0).

ALTER TABLE "edit_project_canvas" ADD COLUMN "id" TEXT;
-- gen_random_uuid() is built into PostgreSQL 13+. New rows get a cuid from Prisma.
UPDATE "edit_project_canvas" SET "id" = gen_random_uuid()::text WHERE "id" IS NULL;
ALTER TABLE "edit_project_canvas" ALTER COLUMN "id" SET NOT NULL;

ALTER TABLE "edit_project_canvas" ADD COLUMN "name" TEXT NOT NULL DEFAULT 'Main';
ALTER TABLE "edit_project_canvas" ADD COLUMN "position" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "edit_project_canvas" DROP CONSTRAINT "edit_project_canvas_pkey";
ALTER TABLE "edit_project_canvas" ADD CONSTRAINT "edit_project_canvas_pkey" PRIMARY KEY ("id");

CREATE INDEX "edit_project_canvas_projectId_position_idx" ON "edit_project_canvas"("projectId", "position");

-- Paid creative series runs (idempotent per client requestId).
CREATE TABLE "canvas_series_run" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "status" "GenerationStatus" NOT NULL,
    "presetIds" JSONB NOT NULL,
    "templateId" TEXT,
    "costCredits" INTEGER NOT NULL,
    "canvasIds" JSONB,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "canvas_series_run_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "canvas_series_run_userId_requestId_key" ON "canvas_series_run"("userId", "requestId");
CREATE INDEX "canvas_series_run_projectId_idx" ON "canvas_series_run"("projectId");

ALTER TABLE "canvas_series_run" ADD CONSTRAINT "canvas_series_run_projectId_fkey"
    FOREIGN KEY ("projectId") REFERENCES "edit_project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
