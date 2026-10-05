-- Canvas editor: one application-owned CanvasDocument per edit project.
CREATE TABLE "edit_project_canvas" (
    "projectId" TEXT NOT NULL,
    "document" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "edit_project_canvas_pkey" PRIMARY KEY ("projectId")
);

ALTER TABLE "edit_project_canvas" ADD CONSTRAINT "edit_project_canvas_projectId_fkey"
    FOREIGN KEY ("projectId") REFERENCES "edit_project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
