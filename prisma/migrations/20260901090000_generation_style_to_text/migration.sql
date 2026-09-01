-- Widen image_generation.style from the GenerationStyle enum to free text so the
-- style set lives in application code instead of the database schema.
ALTER TABLE "image_generation" ALTER COLUMN "style" TYPE TEXT USING "style"::TEXT;

DROP TYPE "GenerationStyle";
