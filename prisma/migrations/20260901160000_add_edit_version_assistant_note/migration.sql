-- A model may answer an edit prompt with text (e.g. a clarifying question)
-- instead of an image. That reply is stored here, not in errorMessage, so the
-- chat can render it as a normal assistant turn rather than an error.
ALTER TABLE "edit_version" ADD COLUMN "assistantNote" TEXT;
