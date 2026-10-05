# 08 · Canvas Image Upload

**Purpose**: Let users upload their own images as canvas elements, stored as project assets on S3.
**Audience**: Implementer of task 08.
**Last Updated**: 2026-09-29

## Context

Task 04 only allows project-version images. Uploading needs a server endpoint, because images are stored in S3 through `LocalStorage` (`src/shared/lib/storage/local-storage.ts`) and validated with `ImageProcessor.validateImage` (see `create-project.usecase.ts`).

Vercel caps request bodies at about 4.5 MB. `src/shared/lib/upload/resize-image.ts` already exists to shrink images on the client before upload.

## Goal

The "Add image" panel has an Upload option. The file is resized on the client, uploaded to the project's asset storage, and added to the canvas as a `CanvasImageElement` with `source: { kind: 'upload', assetKey }`.

## Scope

- `LocalStorage.saveProjectAsset(userId, projectId, assetId, buffer, ext)` → key `projects/{userId}/{projectId}/assets/{assetId}{ext}`, returns the public URL. It sits under the prefix that the 07 ownership check allows.
- `src/entities/canvas/api/server/use-cases/upload-canvas-asset.usecase.ts`: ownership check, `ImageProcessor.validateImage`, save, return `{ url, assetKey, width, height }` (dimensions via `sharp` metadata, already a dependency).
- Route `src/app/api/projects/[id]/canvas/assets/route.ts` `POST` (multipart). Same 5 MB guard and error handling as `src/app/api/projects/route.ts`.
- Client service `uploadCanvasAsset(projectId, file)` in `src/entities/canvas/api/client/services/canvas.service.ts`.
- `add-image-panel.tsx`: reuse the `react-dropzone` pattern from `src/features/photo-editor/ui/upload-dropzone.tsx`. Call `resizeImageForUpload` before upload, show progress and error toasts (`sonner`), and on success dispatch `add-element` using the returned dimensions.

## Out of Scope

- Using gallery generations (`image_generation`) as a source. Possible later, but it needs a gallery picker and an ownership rule for `generations/…` keys.
- Deleting orphaned asset files when elements are removed (see risks).
- Drag-and-drop of files directly onto the stage (nice-to-have).

## Implementation Notes

- The DI binding is in `container.server.ts`.
- Credits: uploading is free (the paid parts are HD export and smart tools).
- Accept jpeg/png/webp to match `getContentType` in `local-storage.ts`.

## Acceptance Criteria

- [ ] Uploading a JPG or PNG adds it to the canvas at the correct aspect ratio, and it persists after reload.
- [ ] A 12 MB photo is resized on the client and uploads without a 413.
- [ ] Non-image or corrupted files are rejected with a clear toast and nothing is added.
- [ ] Uploading to a foreign project returns 404.
- [ ] E2E: upload the `tests/e2e/fixtures/editor-upload.png` fixture and assert the element is added (happy path). Uploading a `.txt` file shows an error (edge case).

## Dependencies

04, 07.

## Risks / Edge Cases

- Orphaned S3 objects: assets whose elements were deleted, or whose project was deleted, stay in S3. Deletion of project image prefixes should be checked against existing project-delete behavior. Flag it for a cleanup task.
- An upload that succeeds when the save then fails leaves an element pointing to a valid asset. That's fine, since autosave retries.
