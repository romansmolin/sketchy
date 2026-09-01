# Chat Photo Editor (Stage 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Conversational photo editor at `/editor`: upload a photo, edit it through chat prompts, every successful edit creates a restorable version, each edit costs 10 credits.

**Architecture:** New vertical slice (`edit_project` + `edit_version` tables, `edit-project` entity, `photo-editor` feature, `(editor)` route group with its own dark layout) built beside the untouched style flow. Gemini image editing goes behind an `IImageEditProvider` interface; the retry/finish-reason logic is extracted into a shared helper used by both the old style service and the new provider. Chat messages are derived from the version list — no message table.

**Tech Stack:** Next.js 16 App Router, Prisma 7 + PostgreSQL, Inversify DI, better-auth, AWS S3, `@google/genai` (`gemini-2.5-flash-image`), axios, react-dropzone, react-compare-slider, Tailwind 4, Playwright.

**Spec:** `docs/superpowers/specs/2026-09-01-chat-photo-editor-design.md`

## Global Constraints

- Edit cost: exactly **10 credits** per prompt (`EDIT_COST_CREDITS = 10`); credits deducted **only after** a successful generation; failure charges nothing.
- Uploads: PNG or JPEG only, max **5 MB**; WebP stays rejected.
- Prompt: trimmed, 1–1000 chars (zod).
- Provider API keys never reach the browser; frontend talks only to our API routes.
- Ownership failures return **404** (do not leak existence).
- Dark theme applies only to the `(editor)` route group.
- Do NOT run `prisma migrate dev` (an unrelated pending payment migration exists). Apply SQL manually, then `prisma migrate resolve --applied`, then `npx prisma generate`.
- `prisma/schema.prisma` and `src/shared/lib/di/container.server.ts` contain the maintainer's uncommitted payment-WIP changes: stage ONLY your own hunks with `git add -p` (never `git add` the whole file), and never revert those files.
- Code style: 4-space indent, single quotes, no semicolons, kebab-case filenames — match the surrounding code.
- Verification loop for every task: `npx tsc --noEmit -p tsconfig.json` clean, `npx eslint <touched files>` clean (ignore pre-existing `no-img-element` warnings; plain `<img>` is the repo's pattern).
- Dev server for manual/e2e checks: `npm run dev` (port 3000; kill stale `next dev` processes first). Seeded test user: `test@example.com` / `test12345` (recreate with `npm run db:seed`).
- Commit messages end with:
  `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>` and
  `Claude-Session: https://claude.ai/code/session_01V3Kn6gwZA9RvHiYcFqzndj`

---

### Task 1: Database schema and migration

**Files:**
- Modify: `prisma/schema.prisma` (add two models, one column on `credit_transaction`, one back-relation on `user`)
- Create: `prisma/migrations/20260901120000_add_edit_projects/migration.sql`

**Interfaces:**
- Consumes: existing `GenerationStatus` enum, `user` and `credit_transaction` models.
- Produces: Prisma client models `prisma.edit_project`, `prisma.edit_version`; `credit_transaction.editVersionId` column. Later tasks rely on these exact names.

- [ ] **Step 1: Add models to `prisma/schema.prisma`**

Insert after the `image_generation` block:

```prisma
// Chat photo editor
model edit_project {
  id        String   @id @default(cuid())
  userId    String
  name      String
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  user     user           @relation(fields: [userId], references: [id], onDelete: Cascade)
  versions edit_version[]

  @@index([userId, updatedAt(sort: Desc)])
  @@map("edit_project")
}

model edit_version {
  id              String           @id @default(cuid())
  projectId       String
  parentVersionId String?
  prompt          String?
  status          GenerationStatus
  imageUrl        String?
  errorMessage    String?
  costCredits     Int              @default(0)
  createdAt       DateTime         @default(now())

  project           edit_project        @relation(fields: [projectId], references: [id], onDelete: Cascade)
  parent            edit_version?       @relation("VersionChain", fields: [parentVersionId], references: [id], onDelete: SetNull)
  children          edit_version[]      @relation("VersionChain")
  creditTransaction credit_transaction?

  @@index([projectId, createdAt])
  @@map("edit_version")
}
```

In `model user`, next to the existing back-relations, add:

```prisma
  editProjects edit_project[]
```

In `model credit_transaction`, next to `paymentTokenId`, add the column and relation:

```prisma
  editVersionId String? @unique
```

```prisma
  editVersion   edit_version? @relation(fields: [editVersionId], references: [id], onDelete: SetNull)
```

- [ ] **Step 2: Write the migration SQL**

`prisma/migrations/20260901120000_add_edit_projects/migration.sql`:

```sql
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
```

- [ ] **Step 3: Apply the SQL directly (NOT `prisma migrate dev`)**

```bash
node --env-file=.env -e "
const fs = require('fs')
import('pg').then(async ({ default: pg }) => {
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL })
    const sql = fs.readFileSync('prisma/migrations/20260901120000_add_edit_projects/migration.sql', 'utf8')
    await pool.query(sql)
    const r = await pool.query(\"select table_name from information_schema.tables where table_name in ('edit_project','edit_version')\")
    console.log(r.rows)
    await pool.end()
})"
```

Expected output: both `edit_project` and `edit_version` rows.

- [ ] **Step 4: Mark applied and regenerate the client**

```bash
npx prisma migrate resolve --applied 20260901120000_add_edit_projects
npx prisma generate
npx tsc --noEmit -p tsconfig.json
```

Expected: "marked as applied", generate OK, tsc exit 0.

- [ ] **Step 5: Commit (selective schema staging)**

```bash
git add prisma/migrations/20260901120000_add_edit_projects/
git add -p prisma/schema.prisma   # stage ONLY the edit_project/edit_version/user/credit_transaction hunks; say "n" to any payment_token hunk
git commit -m "feat: edit project and version tables for chat photo editor

edit_project + edit_version (parentVersionId chain, root version = the
original upload), credit_transaction.editVersionId keeps credit history
when versions are deleted.

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01V3Kn6gwZA9RvHiYcFqzndj"
```

---

### Task 2: Pricing config and storage methods

**Files:**
- Create: `src/shared/config/edit-pricing.config.ts`
- Modify: `src/shared/lib/storage/local-storage.ts` (append two static methods to the `LocalStorage` class)

**Interfaces:**
- Consumes: module-level `s3`, `BUCKET`, `getContentType(extension)`, `getPublicUrl(key)` already defined in `local-storage.ts`.
- Produces: `EDIT_COST_CREDITS: number`; `LocalStorage.saveProjectImage(userId: string, projectId: string, versionId: string, buffer: Buffer, extension: string): Promise<string>` (returns public URL); `LocalStorage.deleteObjectByUrl(url: string): Promise<void>`.

- [ ] **Step 1: Create `src/shared/config/edit-pricing.config.ts`**

```ts
/**
 * Pricing for the chat photo editor. Shared by the server (billing) and the
 * client (cost badge on the send button).
 */
export const EDIT_COST_CREDITS = 10
```

- [ ] **Step 2: Append methods inside the `LocalStorage` class**

Add before the closing brace of the class in `src/shared/lib/storage/local-storage.ts`:

```ts
    /**
     * Save a chat-editor version image. Key: projects/<userId>/<projectId>/<versionId>.<ext>
     */
    static async saveProjectImage(
        userId: string,
        projectId: string,
        versionId: string,
        buffer: Buffer,
        extension: string,
    ): Promise<string> {
        const key = `projects/${userId}/${projectId}/${versionId}${extension}`

        await s3.send(
            new PutObjectCommand({
                Bucket: BUCKET,
                Key: key,
                Body: buffer,
                ContentType: getContentType(extension),
            }),
        )

        return getPublicUrl(key)
    }

    /**
     * Delete an object addressed by its public bucket URL. URLs outside this
     * bucket and already-missing objects are ignored.
     */
    static async deleteObjectByUrl(url: string): Promise<void> {
        const prefix = `https://${BUCKET}.s3.${process.env.AWS_S3_REGION}.amazonaws.com/`
        if (!url.startsWith(prefix)) return

        const key = url.slice(prefix.length)
        try {
            await s3.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }))
        } catch {
            // Ignore — object may already be gone
        }
    }
```

- [ ] **Step 3: Verify**

```bash
npx tsc --noEmit -p tsconfig.json
npx eslint src/shared/config/edit-pricing.config.ts src/shared/lib/storage/local-storage.ts
```

Expected: both clean.

- [ ] **Step 4: Commit**

```bash
git add src/shared/config/edit-pricing.config.ts src/shared/lib/storage/local-storage.ts
git commit -m "feat: edit pricing config and project image storage helpers

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01V3Kn6gwZA9RvHiYcFqzndj"
```

---

### Task 3: Shared Gemini helper + image edit provider

**Files:**
- Create: `src/shared/lib/ai/gemini/generate-image-content.ts`
- Modify: `src/shared/lib/ai/gemini/gemini-ai.service.ts` (delegate to the helper; behavior unchanged)
- Create: `src/entities/edit-project/api/server/interfaces/image-edit-provider.interface.ts`
- Create: `src/entities/edit-project/api/server/adapters/gemini-image-edit.provider.ts`

**Interfaces:**
- Consumes: `GoogleGenAI` from `@google/genai`.
- Produces:
  - `generateImageContent(req: { client: GoogleGenAI; model: string; prompt: string; imageBuffer: Buffer; mimeType: string; logPrefix: string }): Promise<{ buffer: Buffer; mimeType: string }>`
  - `interface ImageEditInput { imageBuffer: Buffer; mimeType: string; prompt: string }`
  - `interface ImageEditResult { buffer: Buffer; mimeType: string }`
  - `interface IImageEditProvider { editImage(input: ImageEditInput): Promise<ImageEditResult> }`
  - `class GeminiImageEditProvider implements IImageEditProvider` (injectable). DI binding happens in Task 5.

- [ ] **Step 1: Create `src/shared/lib/ai/gemini/generate-image-content.ts`**

Move the retry loop, constants, `BLOCKING_FINISH_REASONS`, `sleep` and `summarizeResponse` out of `gemini-ai.service.ts` into this parameterized helper. The logic must stay byte-for-byte equivalent (3 attempts, 500 ms base backoff doubled per retry, fail fast on blocking finish reasons, structured logs), only the log prefix and return type change:

```ts
import 'server-only'
import { GenerateContentResponse, GoogleGenAI, Part } from '@google/genai'

/** Total attempts (initial + retries) for transient image-generation failures. */
const MAX_ATTEMPTS = 3

/** Base backoff in ms; doubled each retry. */
const RETRY_BASE_DELAY_MS = 500

/**
 * Finish reasons that mean the request was rejected deterministically. Retrying
 * the identical request will not help, so fail fast with a user-facing message.
 */
const BLOCKING_FINISH_REASONS = new Set([
    'IMAGE_SAFETY',
    'IMAGE_PROHIBITED_CONTENT',
    'PROHIBITED_CONTENT',
    'SAFETY',
    'RECITATION',
    'BLOCKLIST',
    'SPII',
])

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** Compact, log-safe view of a Gemini response (no base64 image blobs). */
const summarizeResponse = (response: GenerateContentResponse) => {
    const candidate = response?.candidates?.[0]
    const parts = candidate?.content?.parts ?? []
    return {
        responseId: response?.responseId,
        modelVersion: response?.modelVersion,
        finishReason: candidate?.finishReason,
        blockReason: response?.promptFeedback?.blockReason,
        safetyRatings: candidate?.safetyRatings,
        promptSafetyRatings: response?.promptFeedback?.safetyRatings,
        parts: parts.map((p: Part) => ({
            hasImage: Boolean(p?.inlineData?.data),
            imageMimeType: p?.inlineData?.mimeType,
            text: p?.text,
        })),
        usage: response?.usageMetadata,
    }
}

export interface GeminiImageRequest {
    client: GoogleGenAI
    model: string
    prompt: string
    imageBuffer: Buffer
    mimeType: string
    logPrefix: string
}

export interface GeminiImageOutput {
    buffer: Buffer
    mimeType: string
}

/**
 * Sends image+prompt to a Gemini image model and returns the generated image,
 * retrying transient failures (e.g. IMAGE_OTHER) and failing fast on content
 * blocks. Shared by the style-transform service and the chat-edit provider.
 */
export async function generateImageContent(req: GeminiImageRequest): Promise<GeminiImageOutput> {
    const { client, model, prompt, imageBuffer, mimeType, logPrefix } = req
    const base64Image = imageBuffer.toString('base64')
    let lastFinishReason = 'UNKNOWN'

    console.info(`${logPrefix} generateImage start`, {
        model,
        prompt,
        inputMimeType: mimeType,
        inputBytes: imageBuffer.length,
        maxAttempts: MAX_ATTEMPTS,
    })

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        let response: GenerateContentResponse
        try {
            response = await client.models.generateContent({
                model,
                contents: [
                    {
                        role: 'user',
                        parts: [
                            { inlineData: { data: base64Image, mimeType } },
                            { text: prompt },
                        ],
                    },
                ],
            })
        } catch (error) {
            console.error(`${logPrefix} request threw`, {
                attempt,
                error: error instanceof Error ? error.message : error,
            })
            throw error
        }

        const candidate = response?.candidates?.[0]
        const parts = candidate?.content?.parts ?? []
        const imagePart = parts.find((p: Part) => p?.inlineData?.data)

        console.info(`${logPrefix} response`, { attempt, ...summarizeResponse(response) })

        if (imagePart?.inlineData?.data) {
            const base64 = imagePart.inlineData.data as string
            const outMime = (imagePart.inlineData.mimeType as string | undefined) ?? 'image/png'
            console.info(`${logPrefix} generateImage ok`, {
                attempt,
                outputMimeType: outMime,
                outputBytes: Math.floor((base64.length * 3) / 4),
            })
            return { buffer: Buffer.from(base64, 'base64'), mimeType: outMime }
        }

        lastFinishReason = candidate?.finishReason ?? 'UNKNOWN'

        if (BLOCKING_FINISH_REASONS.has(lastFinishReason)) {
            console.warn(`${logPrefix} blocked`, {
                attempt,
                finishReason: lastFinishReason,
                safetyRatings: candidate?.safetyRatings,
                promptBlockReason: response?.promptFeedback?.blockReason,
            })
            throw new Error(
                `Image was rejected by the AI content filters (${lastFinishReason}). Try a different photo.`,
            )
        }

        if (attempt < MAX_ATTEMPTS) {
            const delay = RETRY_BASE_DELAY_MS * 2 ** (attempt - 1)
            console.warn(`${logPrefix} no image, retrying`, {
                attempt,
                finishReason: lastFinishReason,
                retryInMs: delay,
            })
            await sleep(delay)
            continue
        }

        const textFallback = parts
            .map((p: Part) => p?.text)
            .filter(Boolean)
            .join('\n')

        console.error(`${logPrefix} gave up`, {
            attempts: MAX_ATTEMPTS,
            finishReason: lastFinishReason,
            textFallback: textFallback || null,
            lastResponse: summarizeResponse(response),
        })

        throw new Error(
            `Gemini did not return an image after ${MAX_ATTEMPTS} attempts ` +
                `(finishReason: ${lastFinishReason}).` +
                (textFallback ? ` Text response: ${textFallback}` : ''),
        )
    }

    throw new Error(`Gemini image generation failed (finishReason: ${lastFinishReason}).`)
}
```

- [ ] **Step 2: Rewrite `src/shared/lib/ai/gemini/gemini-ai.service.ts` as a thin wrapper**

Replace the whole file body (class keeps its name and interface — the style flow's callers do not change):

```ts
import 'server-only'
import { injectable } from 'inversify'
import { IGeminiAiService } from './gemini-ai.interface'
import { GoogleGenAI } from '@google/genai'
import { generateImageContent } from './generate-image-content'

const LOG_PREFIX = '[GeminiAiService]'

@injectable()
export class GaminiAiServie implements IGeminiAiService {
    private geminiAiClient: GoogleGenAI
    private model: string

    constructor() {
        this.geminiAiClient = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
        this.model = 'gemini-2.5-flash-image'
    }

    async generateImage(input: {
        prompt: string
        imageBuffer: Buffer
        mimeType: string
    }): Promise<string> {
        const result = await generateImageContent({
            client: this.geminiAiClient,
            model: this.model,
            prompt: input.prompt,
            imageBuffer: input.imageBuffer,
            mimeType: input.mimeType,
            logPrefix: LOG_PREFIX,
        })

        return `data:${result.mimeType};base64,${result.buffer.toString('base64')}`
    }
}
```

- [ ] **Step 3: Create the provider interface**

`src/entities/edit-project/api/server/interfaces/image-edit-provider.interface.ts`:

```ts
export interface ImageEditInput {
    imageBuffer: Buffer
    mimeType: string
    prompt: string
}

export interface ImageEditResult {
    buffer: Buffer
    mimeType: string
}

/**
 * Abstraction over the AI image-editing backend. The rest of the app depends
 * only on this interface; swapping providers (OpenAI, Flux, ...) is a new
 * implementation plus a DI rebind. Stage 3 extends the input with mask/quality.
 */
export interface IImageEditProvider {
    editImage(input: ImageEditInput): Promise<ImageEditResult>
}
```

- [ ] **Step 4: Create `src/entities/edit-project/api/server/adapters/gemini-image-edit.provider.ts`**

```ts
import 'server-only'
import { injectable } from 'inversify'
import { GoogleGenAI } from '@google/genai'
import { generateImageContent } from '@/shared/lib/ai/gemini/generate-image-content'
import type {
    IImageEditProvider,
    ImageEditInput,
    ImageEditResult,
} from '../interfaces/image-edit-provider.interface'

const LOG_PREFIX = '[GeminiImageEditProvider]'

@injectable()
export class GeminiImageEditProvider implements IImageEditProvider {
    private client: GoogleGenAI
    private model: string

    constructor() {
        this.client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
        this.model = 'gemini-2.5-flash-image'
    }

    async editImage(input: ImageEditInput): Promise<ImageEditResult> {
        return generateImageContent({
            client: this.client,
            model: this.model,
            prompt: input.prompt,
            imageBuffer: input.imageBuffer,
            mimeType: input.mimeType,
            logPrefix: LOG_PREFIX,
        })
    }
}
```

- [ ] **Step 5: Verify — including that the style flow still works**

```bash
npx tsc --noEmit -p tsconfig.json
npx eslint src/shared/lib/ai/gemini src/entities/edit-project
```

Then start the dev server and run one real style generation (proves the refactor changed nothing):

```bash
pkill -9 -f "next dev"; npm run dev &            # wait for ready
node -e "require('sharp')({create:{width:512,height:512,channels:3,background:{r:90,g:120,b:150}}}).png().toFile('/tmp/probe.png').then(()=>console.log('ok'))"
TOK=$(curl -s -X POST http://localhost:3000/api/auth/sign-in/email -H 'Content-Type: application/json' -H 'Origin: http://localhost:3000' -d '{"email":"test@example.com","password":"test12345"}' -c - | grep session_token | awk '{print $NF}')
curl -s -o /dev/null -w '%{http_code}\n' -X POST http://localhost:3000/api/generations -H "Cookie: better-auth.session_token=$TOK" -F "file=@/tmp/probe.png;type=image/png" -F "style=drawing"
```

Expected: `201`.

- [ ] **Step 6: Commit**

```bash
git add src/shared/lib/ai/gemini/generate-image-content.ts src/shared/lib/ai/gemini/gemini-ai.service.ts src/entities/edit-project/api/server/interfaces/image-edit-provider.interface.ts src/entities/edit-project/api/server/adapters/gemini-image-edit.provider.ts
git commit -m "feat: image edit provider abstraction over shared Gemini helper

Retry/finish-reason logic moves to generate-image-content, used by both the
style service (behavior unchanged, verified with a real generation) and the
new IImageEditProvider for the chat editor.

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01V3Kn6gwZA9RvHiYcFqzndj"
```

---

### Task 4: Entity types, repository, credit-transaction link

**Files:**
- Create: `src/entities/edit-project/model/types.ts`
- Create: `src/entities/edit-project/api/server/interfaces/edit-project-repository.interface.ts`
- Create: `src/entities/edit-project/api/server/repositories/prisma-edit-project.repository.ts`
- Modify: `src/entities/credit/model/types.ts` (add `editVersionId` to `CreateTransactionInput`)
- Modify: `src/entities/credit/api/server/repositories/prisma-credit.repository.ts` (persist it)

**Interfaces:**
- Consumes: Prisma models from Task 1.
- Produces (used by Tasks 5–7):

```ts
type EditVersionStatus = 'processing' | 'completed' | 'failed'
interface EditProject { id: string; userId: string; name: string; createdAt: Date; updatedAt: Date }
interface EditVersion {
    id: string; projectId: string; parentVersionId: string | null; prompt: string | null
    status: EditVersionStatus; imageUrl: string | null; errorMessage: string | null
    costCredits: number; createdAt: Date
}
interface EditProjectListItem extends EditProject { thumbnailUrl: string | null }
interface IEditProjectRepository {
    createProject(userId: string, name: string): Promise<EditProject>
    findProjectById(id: string): Promise<EditProject | null>
    findProjectsByUserId(userId: string, limit?: number): Promise<EditProjectListItem[]>
    touchProject(id: string): Promise<void>
    deleteProject(id: string): Promise<void>
    createVersion(input: CreateEditVersionInput): Promise<EditVersion>
    findVersionById(id: string): Promise<EditVersion | null>
    findVersionsByProjectId(projectId: string): Promise<EditVersion[]>
    updateVersion(id: string, input: UpdateEditVersionInput): Promise<EditVersion>
}
```

- [ ] **Step 1: Create `src/entities/edit-project/model/types.ts`**

```ts
/**
 * Chat photo editor domain types. The original upload is the root version
 * (parentVersionId/prompt null, costCredits 0); every successful prompt adds a
 * child version. Versions are never overwritten.
 */

export type EditVersionStatus = 'processing' | 'completed' | 'failed'

export interface EditProject {
    id: string
    userId: string
    name: string
    createdAt: Date
    updatedAt: Date
}

export interface EditVersion {
    id: string
    projectId: string
    parentVersionId: string | null
    prompt: string | null
    status: EditVersionStatus
    imageUrl: string | null
    errorMessage: string | null
    costCredits: number
    createdAt: Date
}

export interface EditProjectListItem extends EditProject {
    /** Latest completed version's image, for sidebar thumbnails. */
    thumbnailUrl: string | null
}

export interface CreateEditVersionInput {
    projectId: string
    parentVersionId?: string | null
    prompt?: string | null
    status: EditVersionStatus
    imageUrl?: string | null
    costCredits?: number
}

export interface UpdateEditVersionInput {
    status?: EditVersionStatus
    imageUrl?: string
    errorMessage?: string
}
```

- [ ] **Step 2: Create the repository interface**

`src/entities/edit-project/api/server/interfaces/edit-project-repository.interface.ts`:

```ts
import type {
    CreateEditVersionInput,
    EditProject,
    EditProjectListItem,
    EditVersion,
    UpdateEditVersionInput,
} from '../../../model/types'

export interface IEditProjectRepository {
    createProject(userId: string, name: string): Promise<EditProject>
    findProjectById(id: string): Promise<EditProject | null>
    findProjectsByUserId(userId: string, limit?: number): Promise<EditProjectListItem[]>
    touchProject(id: string): Promise<void>
    deleteProject(id: string): Promise<void>

    createVersion(input: CreateEditVersionInput): Promise<EditVersion>
    findVersionById(id: string): Promise<EditVersion | null>
    findVersionsByProjectId(projectId: string): Promise<EditVersion[]>
    updateVersion(id: string, input: UpdateEditVersionInput): Promise<EditVersion>
}
```

- [ ] **Step 3: Create `src/entities/edit-project/api/server/repositories/prisma-edit-project.repository.ts`**

```ts
import { injectable } from 'inversify'
import { prisma } from '@/shared/lib/database/prisma'
import { IEditProjectRepository } from '../interfaces/edit-project-repository.interface'
import type {
    CreateEditVersionInput,
    EditProject,
    EditProjectListItem,
    EditVersion,
    EditVersionStatus,
    UpdateEditVersionInput,
} from '../../../model/types'

type ProjectRow = {
    id: string
    userId: string
    name: string
    createdAt: Date
    updatedAt: Date
}

type VersionRow = {
    id: string
    projectId: string
    parentVersionId: string | null
    prompt: string | null
    status: string
    imageUrl: string | null
    errorMessage: string | null
    costCredits: number
    createdAt: Date
}

@injectable()
export class PrismaEditProjectRepository implements IEditProjectRepository {
    async createProject(userId: string, name: string): Promise<EditProject> {
        const project = await prisma.edit_project.create({
            data: {
                id: crypto.randomUUID(),
                userId,
                name,
                createdAt: new Date(),
                updatedAt: new Date(),
            },
        })
        return this.mapProject(project)
    }

    async findProjectById(id: string): Promise<EditProject | null> {
        const project = await prisma.edit_project.findUnique({ where: { id } })
        return project ? this.mapProject(project) : null
    }

    async findProjectsByUserId(userId: string, limit = 20): Promise<EditProjectListItem[]> {
        const projects = await prisma.edit_project.findMany({
            where: { userId },
            orderBy: { updatedAt: 'desc' },
            take: limit,
            include: {
                versions: {
                    where: { status: 'completed' },
                    orderBy: { createdAt: 'desc' },
                    take: 1,
                },
            },
        })

        return projects.map((project) => ({
            ...this.mapProject(project),
            thumbnailUrl: project.versions[0]?.imageUrl ?? null,
        }))
    }

    async touchProject(id: string): Promise<void> {
        await prisma.edit_project.update({
            where: { id },
            data: { updatedAt: new Date() },
        })
    }

    async deleteProject(id: string): Promise<void> {
        await prisma.edit_project.delete({ where: { id } })
    }

    async createVersion(input: CreateEditVersionInput): Promise<EditVersion> {
        const version = await prisma.edit_version.create({
            data: {
                id: crypto.randomUUID(),
                projectId: input.projectId,
                parentVersionId: input.parentVersionId ?? null,
                prompt: input.prompt ?? null,
                status: input.status,
                imageUrl: input.imageUrl ?? null,
                errorMessage: null,
                costCredits: input.costCredits ?? 0,
                createdAt: new Date(),
            },
        })
        return this.mapVersion(version)
    }

    async findVersionById(id: string): Promise<EditVersion | null> {
        const version = await prisma.edit_version.findUnique({ where: { id } })
        return version ? this.mapVersion(version) : null
    }

    async findVersionsByProjectId(projectId: string): Promise<EditVersion[]> {
        const versions = await prisma.edit_version.findMany({
            where: { projectId },
            orderBy: { createdAt: 'asc' },
        })
        return versions.map((v) => this.mapVersion(v))
    }

    async updateVersion(id: string, input: UpdateEditVersionInput): Promise<EditVersion> {
        const version = await prisma.edit_version.update({
            where: { id },
            data: input,
        })
        return this.mapVersion(version)
    }

    private mapProject(row: ProjectRow): EditProject {
        return {
            id: row.id,
            userId: row.userId,
            name: row.name,
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
        }
    }

    private mapVersion(row: VersionRow): EditVersion {
        return {
            id: row.id,
            projectId: row.projectId,
            parentVersionId: row.parentVersionId,
            prompt: row.prompt,
            status: row.status as EditVersionStatus,
            imageUrl: row.imageUrl,
            errorMessage: row.errorMessage,
            costCredits: row.costCredits,
            createdAt: row.createdAt,
        }
    }
}
```

- [ ] **Step 4: Extend the credit transaction input**

In `src/entities/credit/model/types.ts`, `CreateTransactionInput` gains one optional field next to `paymentTokenId`:

```ts
    editVersionId?: string
```

In `src/entities/credit/api/server/repositories/prisma-credit.repository.ts`, inside `createTransaction`'s `data` object, next to `paymentTokenId`:

```ts
                editVersionId: input.editVersionId || null,
```

- [ ] **Step 5: Verify**

```bash
npx tsc --noEmit -p tsconfig.json
npx eslint src/entities/edit-project src/entities/credit/model/types.ts
```

Expected: clean (the pre-existing `no-explicit-any` errors in `prisma-credit.repository.ts` lines ~92/102 are not yours; do not fix or worsen them).

- [ ] **Step 6: Commit**

```bash
git add src/entities/edit-project/model src/entities/edit-project/api/server/interfaces/edit-project-repository.interface.ts src/entities/edit-project/api/server/repositories src/entities/credit/model/types.ts src/entities/credit/api/server/repositories/prisma-credit.repository.ts
git commit -m "feat: edit-project entity types and Prisma repository

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01V3Kn6gwZA9RvHiYcFqzndj"
```

---

### Task 5: Use cases, DTO, DI bindings

**Files:**
- Create: `src/entities/edit-project/api/server/contracts/apply-edit.dto.ts`
- Create: `src/entities/edit-project/api/server/use-cases/create-project.usecase.ts`
- Create: `src/entities/edit-project/api/server/use-cases/get-projects.usecase.ts`
- Create: `src/entities/edit-project/api/server/use-cases/get-project.usecase.ts`
- Create: `src/entities/edit-project/api/server/use-cases/apply-edit.usecase.ts`
- Create: `src/entities/edit-project/api/server/use-cases/delete-project.usecase.ts`
- Modify: `src/shared/lib/di/container.server.ts` (imports + bindings; SELECTIVE STAGING)

**Interfaces:**
- Consumes: Task 2 storage/pricing, Task 3 provider, Task 4 repository, existing `ICreditRepository`, `ImageProcessor.validateImage`, `AppError`, `ErrorCode`.
- Produces (route layer in Task 6 calls exactly these):
  - `CreateProjectUseCase.execute(userId: string, input: { fileBuffer: Buffer; filename: string }): Promise<{ project: EditProject; version: EditVersion }>`
  - `GetProjectsUseCase.execute(userId: string, limit?: number): Promise<EditProjectListItem[]>`
  - `GetProjectUseCase.execute(userId: string, projectId: string): Promise<{ project: EditProject; versions: EditVersion[] }>`
  - `ApplyEditUseCase.execute(userId: string, projectId: string, input: { prompt: string; baseVersionId?: string }): Promise<EditVersion>`
  - `DeleteProjectUseCase.execute(userId: string, projectId: string): Promise<void>`
  - `applyEditSchema` zod: `{ prompt: string (trim 1..1000), baseVersionId?: string }`

- [ ] **Step 1: DTO — `contracts/apply-edit.dto.ts`**

```ts
import { z } from 'zod'

export const applyEditSchema = z.object({
    prompt: z
        .string()
        .trim()
        .min(1, 'Describe what you want to change')
        .max(1000, 'Prompt must be at most 1000 characters'),
    baseVersionId: z.string().optional(),
})

export type ApplyEditDto = z.infer<typeof applyEditSchema>
```

- [ ] **Step 2: `use-cases/create-project.usecase.ts`**

```ts
import { inject, injectable } from 'inversify'
import type { IEditProjectRepository } from '../interfaces/edit-project-repository.interface'
import type { EditProject, EditVersion } from '../../../model/types'
import { LocalStorage } from '@/shared/lib/storage/local-storage'
import { ImageProcessor } from '@/shared/lib/storage/image-processor'
import { AppError } from '@/shared/errors/app-error'

export interface CreateProjectInput {
    fileBuffer: Buffer
    filename: string
}

const projectNameFrom = (filename: string): string => {
    const base = filename.replace(/\.[^.]+$/, '').trim()
    return (base || 'Untitled edit').slice(0, 60)
}

const extensionFrom = (filename: string): string => {
    const ext = filename.split('.').pop()?.toLowerCase()
    if (ext === 'jpg' || ext === 'jpeg') return '.jpeg'
    return '.png'
}

@injectable()
export class CreateProjectUseCase {
    constructor(
        @inject('IEditProjectRepository') private repo: IEditProjectRepository,
    ) {}

    /**
     * Creates a project from an upload. The uploaded image becomes the
     * completed root version (parent/prompt null, cost 0).
     */
    async execute(
        userId: string,
        input: CreateProjectInput,
    ): Promise<{ project: EditProject; version: EditVersion }> {
        const validation = await ImageProcessor.validateImage(input.fileBuffer)
        if (!validation.valid) {
            throw AppError.validationError('Invalid image', [
                { field: 'file', message: validation.error || 'Invalid image' },
            ])
        }

        const project = await this.repo.createProject(userId, projectNameFrom(input.filename))

        const version = await this.repo.createVersion({
            projectId: project.id,
            status: 'processing',
        })

        const imageUrl = await LocalStorage.saveProjectImage(
            userId,
            project.id,
            version.id,
            input.fileBuffer,
            extensionFrom(input.filename),
        )

        const completed = await this.repo.updateVersion(version.id, {
            status: 'completed',
            imageUrl,
        })

        return { project, version: completed }
    }
}
```

- [ ] **Step 3: `use-cases/get-projects.usecase.ts` and `use-cases/get-project.usecase.ts`**

```ts
import { inject, injectable } from 'inversify'
import type { IEditProjectRepository } from '../interfaces/edit-project-repository.interface'
import type { EditProjectListItem } from '../../../model/types'

@injectable()
export class GetProjectsUseCase {
    constructor(
        @inject('IEditProjectRepository') private repo: IEditProjectRepository,
    ) {}

    async execute(userId: string, limit = 20): Promise<EditProjectListItem[]> {
        return this.repo.findProjectsByUserId(userId, limit)
    }
}
```

```ts
import { inject, injectable } from 'inversify'
import type { IEditProjectRepository } from '../interfaces/edit-project-repository.interface'
import type { EditProject, EditVersion } from '../../../model/types'
import { AppError } from '@/shared/errors/app-error'

@injectable()
export class GetProjectUseCase {
    constructor(
        @inject('IEditProjectRepository') private repo: IEditProjectRepository,
    ) {}

    /** Missing and foreign projects are both 404 — existence is not leaked. */
    async execute(
        userId: string,
        projectId: string,
    ): Promise<{ project: EditProject; versions: EditVersion[] }> {
        const project = await this.repo.findProjectById(projectId)
        if (!project || project.userId !== userId) {
            throw AppError.notFoundError('Project not found')
        }

        const versions = await this.repo.findVersionsByProjectId(projectId)
        return { project, versions }
    }
}
```

- [ ] **Step 4: `use-cases/apply-edit.usecase.ts`**

```ts
import { inject, injectable } from 'inversify'
import type { IEditProjectRepository } from '../interfaces/edit-project-repository.interface'
import type { IImageEditProvider } from '../interfaces/image-edit-provider.interface'
import type { ICreditRepository } from '@/entities/credit/api/server/interfaces/credit-repository.interface'
import type { EditVersion } from '../../../model/types'
import { LocalStorage } from '@/shared/lib/storage/local-storage'
import { AppError } from '@/shared/errors/app-error'
import { ErrorCode } from '@/shared/errors/error-codes'
import { EDIT_COST_CREDITS } from '@/shared/config/edit-pricing.config'

export interface ApplyEditInput {
    prompt: string
    baseVersionId?: string
}

const extensionForMime = (mimeType: string): string => {
    if (mimeType.includes('jpeg') || mimeType.includes('jpg')) return '.jpeg'
    return '.png'
}

@injectable()
export class ApplyEditUseCase {
    constructor(
        @inject('IEditProjectRepository') private repo: IEditProjectRepository,
        @inject('ICreditRepository') private creditRepo: ICreditRepository,
        @inject('IImageEditProvider') private provider: IImageEditProvider,
    ) {}

    async execute(userId: string, projectId: string, input: ApplyEditInput): Promise<EditVersion> {
        const project = await this.repo.findProjectById(projectId)
        if (!project || project.userId !== userId) {
            throw AppError.notFoundError('Project not found')
        }

        const base = await this.resolveBaseVersion(projectId, input.baseVersionId)

        const credits = await this.creditRepo.getOrCreateBalance(userId)
        if (credits.balance < EDIT_COST_CREDITS) {
            throw new AppError('Insufficient credits', ErrorCode.INVALID_INPUT, 400)
        }

        const version = await this.repo.createVersion({
            projectId,
            parentVersionId: base.id,
            prompt: input.prompt,
            status: 'processing',
            costCredits: EDIT_COST_CREDITS,
        })

        try {
            const source = await fetch(base.imageUrl as string)
            if (!source.ok) {
                throw new Error(`Failed to fetch the base image (${source.status})`)
            }
            const imageBuffer = Buffer.from(await source.arrayBuffer())
            const mimeType = source.headers.get('content-type') ?? 'image/png'

            const result = await this.provider.editImage({
                imageBuffer,
                mimeType,
                prompt: input.prompt,
            })

            const imageUrl = await LocalStorage.saveProjectImage(
                userId,
                projectId,
                version.id,
                result.buffer,
                extensionForMime(result.mimeType),
            )

            const completed = await this.repo.updateVersion(version.id, {
                status: 'completed',
                imageUrl,
            })
            await this.repo.touchProject(projectId)

            // Deduct only after success; failure charges nothing.
            const newBalance = credits.balance - EDIT_COST_CREDITS
            await this.creditRepo.updateBalance(userId, newBalance)
            await this.creditRepo.createTransaction({
                userId,
                type: 'spend',
                amount: -EDIT_COST_CREDITS,
                status: 'SUCCESSFUL',
                reason: `Photo edit: ${input.prompt.slice(0, 120)}`,
                editVersionId: version.id,
            })

            return completed
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Image edit failed'
            console.error('[ApplyEditUseCase] edit failed', {
                projectId,
                versionId: version.id,
                userId,
                message,
            })
            await this.repo.updateVersion(version.id, {
                status: 'failed',
                errorMessage: message,
            })
            throw error
        }
    }

    private async resolveBaseVersion(projectId: string, baseVersionId?: string) {
        if (baseVersionId) {
            const base = await this.repo.findVersionById(baseVersionId)
            if (!base || base.projectId !== projectId || base.status !== 'completed' || !base.imageUrl) {
                throw AppError.validationError('Base version is not usable', [
                    { field: 'baseVersionId', message: 'Version not found or not completed' },
                ])
            }
            return base
        }

        const versions = await this.repo.findVersionsByProjectId(projectId)
        const latestCompleted = [...versions]
            .reverse()
            .find((v) => v.status === 'completed' && v.imageUrl)
        if (!latestCompleted) {
            throw AppError.validationError('Project has no completed version to edit')
        }
        return latestCompleted
    }
}
```

- [ ] **Step 5: `use-cases/delete-project.usecase.ts`**

```ts
import { inject, injectable } from 'inversify'
import type { IEditProjectRepository } from '../interfaces/edit-project-repository.interface'
import { LocalStorage } from '@/shared/lib/storage/local-storage'
import { AppError } from '@/shared/errors/app-error'

@injectable()
export class DeleteProjectUseCase {
    constructor(
        @inject('IEditProjectRepository') private repo: IEditProjectRepository,
    ) {}

    /**
     * Removes the project's stored images and the row (versions cascade;
     * credit transactions keep their history via SetNull).
     */
    async execute(userId: string, projectId: string): Promise<void> {
        const project = await this.repo.findProjectById(projectId)
        if (!project || project.userId !== userId) {
            throw AppError.notFoundError('Project not found')
        }

        const versions = await this.repo.findVersionsByProjectId(projectId)
        for (const version of versions) {
            if (version.imageUrl) {
                await LocalStorage.deleteObjectByUrl(version.imageUrl)
            }
        }

        await this.repo.deleteProject(projectId)
    }
}
```

- [ ] **Step 6: DI bindings in `container.server.ts`**

Add imports (near the generation imports):

```ts
import { IEditProjectRepository } from '@/entities/edit-project/api/server/interfaces/edit-project-repository.interface'
import { PrismaEditProjectRepository } from '@/entities/edit-project/api/server/repositories/prisma-edit-project.repository'
import { IImageEditProvider } from '@/entities/edit-project/api/server/interfaces/image-edit-provider.interface'
import { GeminiImageEditProvider } from '@/entities/edit-project/api/server/adapters/gemini-image-edit.provider'
import { CreateProjectUseCase } from '@/entities/edit-project/api/server/use-cases/create-project.usecase'
import { GetProjectsUseCase } from '@/entities/edit-project/api/server/use-cases/get-projects.usecase'
import { GetProjectUseCase } from '@/entities/edit-project/api/server/use-cases/get-project.usecase'
import { ApplyEditUseCase } from '@/entities/edit-project/api/server/use-cases/apply-edit.usecase'
import { DeleteProjectUseCase } from '@/entities/edit-project/api/server/use-cases/delete-project.usecase'
```

Add bindings after the generation block inside `initializeContainer()`:

```ts
    // Edit project (chat photo editor) bindings
    container.bind<IEditProjectRepository>('IEditProjectRepository').to(PrismaEditProjectRepository)
    container.bind<IImageEditProvider>('IImageEditProvider').to(GeminiImageEditProvider)
    container.bind(CreateProjectUseCase).toSelf()
    container.bind(GetProjectsUseCase).toSelf()
    container.bind(GetProjectUseCase).toSelf()
    container.bind(ApplyEditUseCase).toSelf()
    container.bind(DeleteProjectUseCase).toSelf()
```

- [ ] **Step 7: Verify**

```bash
npx tsc --noEmit -p tsconfig.json
npx eslint src/entities/edit-project src/shared/lib/di/container.server.ts
```

Expected: clean.

- [ ] **Step 8: Commit (selective container staging)**

```bash
git add src/entities/edit-project
git add -p src/shared/lib/di/container.server.ts   # stage ONLY the edit-project import block and the edit-project bindings block; "n" to any payment hunk (UpdatePaymentFromReturn/HandleReturn lines)
git commit -m "feat: edit-project use cases and DI bindings

CreateProject (upload -> completed root version), ApplyEdit (base resolve,
balance check, provider call, deduct-after-success), GetProjects/GetProject,
DeleteProject (S3 objects + cascade).

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01V3Kn6gwZA9RvHiYcFqzndj"
```

---

### Task 6: API routes + live verification

**Files:**
- Create: `src/app/api/projects/route.ts` (POST, GET)
- Create: `src/app/api/projects/[id]/route.ts` (GET, DELETE)
- Create: `src/app/api/projects/[id]/edits/route.ts` (POST)
- Create: `src/app/api/projects/[id]/versions/[versionId]/download/route.ts` (GET)

**Interfaces:**
- Consumes: Task 5 use cases via `container.get(...)`, `getSession`, `AppError`, `applyEditSchema`.
- Produces JSON consumed by Task 7's client service:
  - `POST /api/projects` → 201 `{ project, version }`
  - `GET /api/projects` → 200 `{ projects }` (each with `thumbnailUrl`)
  - `GET /api/projects/[id]` → 200 `{ project, versions }`
  - `POST /api/projects/[id]/edits` → 201 `{ version }`; 400 `{ error: 'Insufficient credits' }`
  - `DELETE /api/projects/[id]` → 204
  - `GET .../download` → attachment stream

- [ ] **Step 1: `src/app/api/projects/route.ts`**

```ts
import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/shared/lib/auth/get-session'
import { container } from '@/shared/lib/di/container.server'
import { CreateProjectUseCase } from '@/entities/edit-project/api/server/use-cases/create-project.usecase'
import { GetProjectsUseCase } from '@/entities/edit-project/api/server/use-cases/get-projects.usecase'
import { AppError } from '@/shared/errors/app-error'

const MAX_SIZE = 5 * 1024 * 1024 // 5MB

const handleError = (error: unknown) => {
    if (error instanceof AppError) {
        return NextResponse.json({ error: error.message }, { status: error.statusCode })
    }
    console.error('Projects route error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
}

export async function POST(request: NextRequest) {
    try {
        const session = await getSession()
        if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

        const formData = await request.formData()
        const file = formData.get('file') as File

        if (!file) return NextResponse.json({ error: 'File is required' }, { status: 400 })
        if (file.size > MAX_SIZE)
            return NextResponse.json({ error: 'File too large (max 5MB)' }, { status: 400 })

        const fileBuffer = Buffer.from(await file.arrayBuffer())

        const useCase = container.get(CreateProjectUseCase)
        const result = await useCase.execute(session.user.id, {
            fileBuffer,
            filename: file.name,
        })

        return NextResponse.json(result, { status: 201 })
    } catch (error) {
        return handleError(error)
    }
}

export async function GET(request: NextRequest) {
    try {
        const session = await getSession()
        if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

        const { searchParams } = new URL(request.url)
        const limit = parseInt(searchParams.get('limit') || '20', 10)

        const useCase = container.get(GetProjectsUseCase)
        const projects = await useCase.execute(session.user.id, limit)

        return NextResponse.json({ projects })
    } catch (error) {
        return handleError(error)
    }
}
```

- [ ] **Step 2: `src/app/api/projects/[id]/route.ts`**

```ts
import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/shared/lib/auth/get-session'
import { container } from '@/shared/lib/di/container.server'
import { GetProjectUseCase } from '@/entities/edit-project/api/server/use-cases/get-project.usecase'
import { DeleteProjectUseCase } from '@/entities/edit-project/api/server/use-cases/delete-project.usecase'
import { AppError } from '@/shared/errors/app-error'

const handleError = (error: unknown) => {
    if (error instanceof AppError) {
        return NextResponse.json({ error: error.message }, { status: error.statusCode })
    }
    console.error('Project route error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
}

export async function GET(
    _request: NextRequest,
    context: { params: Promise<{ id: string }> },
) {
    try {
        const session = await getSession()
        if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

        const { id } = await context.params
        const useCase = container.get(GetProjectUseCase)
        const result = await useCase.execute(session.user.id, id)

        return NextResponse.json(result)
    } catch (error) {
        return handleError(error)
    }
}

export async function DELETE(
    _request: NextRequest,
    context: { params: Promise<{ id: string }> },
) {
    try {
        const session = await getSession()
        if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

        const { id } = await context.params
        const useCase = container.get(DeleteProjectUseCase)
        await useCase.execute(session.user.id, id)

        return new NextResponse(null, { status: 204 })
    } catch (error) {
        return handleError(error)
    }
}
```

- [ ] **Step 3: `src/app/api/projects/[id]/edits/route.ts`**

```ts
import { NextRequest, NextResponse } from 'next/server'
import { ZodError } from 'zod'
import { getSession } from '@/shared/lib/auth/get-session'
import { container } from '@/shared/lib/di/container.server'
import { ApplyEditUseCase } from '@/entities/edit-project/api/server/use-cases/apply-edit.usecase'
import { applyEditSchema } from '@/entities/edit-project/api/server/contracts/apply-edit.dto'
import { AppError } from '@/shared/errors/app-error'

export async function POST(
    request: NextRequest,
    context: { params: Promise<{ id: string }> },
) {
    try {
        const session = await getSession()
        if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

        const { id } = await context.params

        let body: unknown
        try {
            body = await request.json()
        } catch {
            return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 })
        }

        const dto = applyEditSchema.parse(body)

        const useCase = container.get(ApplyEditUseCase)
        const version = await useCase.execute(session.user.id, id, dto)

        return NextResponse.json({ version }, { status: 201 })
    } catch (error) {
        if (error instanceof ZodError) {
            return NextResponse.json(
                { error: error.issues[0]?.message ?? 'Invalid request' },
                { status: 400 },
            )
        }
        if (error instanceof AppError) {
            return NextResponse.json({ error: error.message }, { status: error.statusCode })
        }
        console.error('Apply edit route error:', error)
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
}
```

- [ ] **Step 4: `src/app/api/projects/[id]/versions/[versionId]/download/route.ts`**

```ts
import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/shared/lib/auth/get-session'
import { container } from '@/shared/lib/di/container.server'
import { GetProjectUseCase } from '@/entities/edit-project/api/server/use-cases/get-project.usecase'
import { AppError } from '@/shared/errors/app-error'

const extensionFor = (contentType: string | null): string => {
    if (contentType?.includes('jpeg')) return 'jpg'
    return 'png'
}

export async function GET(
    _request: NextRequest,
    context: { params: Promise<{ id: string; versionId: string }> },
) {
    try {
        const session = await getSession()
        if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

        const { id, versionId } = await context.params

        const { versions } = await container.get(GetProjectUseCase).execute(session.user.id, id)
        const index = versions.findIndex((v) => v.id === versionId)
        const version = index >= 0 ? versions[index] : null

        if (!version || !version.imageUrl) {
            return NextResponse.json({ error: 'Version not found' }, { status: 404 })
        }

        const upstream = await fetch(version.imageUrl)
        if (!upstream.ok || !upstream.body) {
            return NextResponse.json({ error: 'Failed to fetch the image' }, { status: 502 })
        }

        const contentType = upstream.headers.get('content-type')
        const filename = `edit-${id}-v${index}.${extensionFor(contentType)}`

        return new NextResponse(upstream.body, {
            status: 200,
            headers: {
                'Content-Type': contentType ?? 'image/png',
                'Content-Disposition': `attachment; filename="${filename}"`,
                'Cache-Control': 'private, max-age=0, no-store',
            },
        })
    } catch (error) {
        if (error instanceof AppError) {
            return NextResponse.json({ error: error.message }, { status: error.statusCode })
        }
        console.error('Version download route error:', error)
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
}
```

- [ ] **Step 5: Verify against the live dev server (real Gemini call)**

```bash
npx tsc --noEmit -p tsconfig.json
pkill -9 -f "next dev"; npm run dev &     # wait until ready
node -e "require('sharp')({create:{width:640,height:480,channels:3,background:{r:140,g:110,b:80}}}).png().toFile('/tmp/photo.png').then(()=>console.log('ok'))"
TOK=$(curl -s -X POST http://localhost:3000/api/auth/sign-in/email -H 'Content-Type: application/json' -H 'Origin: http://localhost:3000' -d '{"email":"test@example.com","password":"test12345"}' -c - | grep session_token | awk '{print $NF}')
C="Cookie: better-auth.session_token=$TOK"

# create project
curl -s -X POST http://localhost:3000/api/projects -H "$C" -F "file=@/tmp/photo.png;type=image/png" > /tmp/proj.json
python3 - <<'EOF'
import json; d=json.load(open('/tmp/proj.json'))
assert d['version']['status']=='completed' and d['version']['parentVersionId'] is None
print('project', d['project']['id'])
EOF
PID=$(python3 -c "import json;print(json.load(open('/tmp/proj.json'))['project']['id'])")

# apply a real edit (~10s)
curl -s -X POST "http://localhost:3000/api/projects/$PID/edits" -H "$C" -H 'Content-Type: application/json' -d '{"prompt":"Make this look like a watercolor painting"}' > /tmp/edit.json
python3 - <<'EOF'
import json; d=json.load(open('/tmp/edit.json'))
v=d['version']; assert v['status']=='completed' and v['costCredits']==10 and v['imageUrl']
print('edit ok', v['id'])
EOF

# insufficient prompt / list / detail / download / 404s
curl -s -o /dev/null -w 'empty prompt: %{http_code}\n'  -X POST "http://localhost:3000/api/projects/$PID/edits" -H "$C" -H 'Content-Type: application/json' -d '{"prompt":"  "}'          # 400
curl -s -o /dev/null -w 'list: %{http_code}\n'          "http://localhost:3000/api/projects" -H "$C"                                                                                  # 200
curl -s -o /dev/null -w 'unauth list: %{http_code}\n'   "http://localhost:3000/api/projects"                                                                                          # 401
curl -s -o /dev/null -w 'foreign 404: %{http_code}\n'   "http://localhost:3000/api/projects/nonexistent-id" -H "$C"                                                                   # 404
VID=$(python3 -c "import json;print(json.load(open('/tmp/edit.json'))['version']['id'])")
curl -s -D - -o /dev/null "http://localhost:3000/api/projects/$PID/versions/$VID/download" -H "$C" | grep -i 'content-disposition'                                                     # attachment; filename="edit-...-v1..."

# delete + verify gone
curl -s -o /dev/null -w 'delete: %{http_code}\n' -X DELETE "http://localhost:3000/api/projects/$PID" -H "$C"                                                                           # 204
curl -s -o /dev/null -w 'after delete: %{http_code}\n' "http://localhost:3000/api/projects/$PID" -H "$C"                                                                               # 404
```

Also confirm credits: balance dropped by exactly 10 for the successful edit (check `/api/credits/balance` before/after), and that the spend transaction with `editVersionId` exists (query `credit_transaction` where `editVersionId` = the version id).

- [ ] **Step 6: Commit**

```bash
git add src/app/api/projects
git commit -m "feat: project API routes for the chat editor

POST/GET /api/projects, GET/DELETE /api/projects/[id],
POST /api/projects/[id]/edits, version download stream. Verified live:
create -> real Gemini edit (10 credits deducted after success) -> download
-> delete.

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01V3Kn6gwZA9RvHiYcFqzndj"
```

---

### Task 7: Client service and hooks

**Files:**
- Create: `src/features/photo-editor/api/client/services/project.service.ts`
- Create: `src/features/photo-editor/model/use-projects.ts`
- Create: `src/features/photo-editor/model/use-editor.ts`
- Create: `src/features/photo-editor/index.ts`

**Interfaces:**
- Consumes: Task 6 endpoints, `apiClient` from `@/shared/api/client/axios.config`, `EDIT_COST_CREDITS`, `normalizeError`.
- Produces (UI in Tasks 8–9 uses exactly these):
  - Service: `createProject(file): Promise<{ project: ProjectDto; version: VersionDto }>`, `getProjects(): Promise<{ projects: ProjectListItemDto[] }>`, `getProject(id)`, `applyEdit(id, prompt, baseVersionId?)`, `deleteProject(id)`, `versionDownloadHref(projectId, versionId): string`
  - `useProjects(): { projects, isLoading, refresh, remove(id) }`
  - `useEditor(projectId): { project, versions, activeVersion, rootVersion, activeVersionId, selectVersion, undo, redo, canUndo, canRedo, isEditing, pendingPrompt, sendPrompt(prompt), insufficientOpen, closeInsufficient, error, download() }`

- [ ] **Step 1: `api/client/services/project.service.ts`**

```ts
import { apiClient } from '@/shared/api/client/axios.config'
import type { EditVersionStatus } from '@/entities/edit-project/model/types'

export interface ProjectDto {
    id: string
    name: string
    createdAt: string
    updatedAt: string
}

export interface ProjectListItemDto extends ProjectDto {
    thumbnailUrl: string | null
}

export interface VersionDto {
    id: string
    projectId: string
    parentVersionId: string | null
    prompt: string | null
    status: EditVersionStatus
    imageUrl: string | null
    errorMessage: string | null
    costCredits: number
    createdAt: string
}

export async function createProject(file: File): Promise<{ project: ProjectDto; version: VersionDto }> {
    const formData = new FormData()
    formData.append('file', file)
    const response = await apiClient.post('/api/projects', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
    })
    return response.data
}

export async function getProjects(): Promise<{ projects: ProjectListItemDto[] }> {
    const response = await apiClient.get('/api/projects')
    return response.data
}

export async function getProject(id: string): Promise<{ project: ProjectDto; versions: VersionDto[] }> {
    const response = await apiClient.get(`/api/projects/${id}`)
    return response.data
}

export async function applyEdit(
    id: string,
    prompt: string,
    baseVersionId?: string,
): Promise<{ version: VersionDto }> {
    const response = await apiClient.post(`/api/projects/${id}/edits`, { prompt, baseVersionId })
    return response.data
}

export async function deleteProject(id: string): Promise<void> {
    await apiClient.delete(`/api/projects/${id}`)
}

export function versionDownloadHref(projectId: string, versionId: string): string {
    return `/api/projects/${projectId}/versions/${versionId}/download`
}
```

- [ ] **Step 2: `model/use-projects.ts`**

```ts
import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { normalizeError } from '@/shared/api/client/error-normalizer'
import {
    deleteProject,
    getProjects,
    type ProjectListItemDto,
} from '../api/client/services/project.service'

export function useProjects() {
    const [projects, setProjects] = useState<ProjectListItemDto[]>([])
    const [isLoading, setIsLoading] = useState(true)

    const refresh = useCallback(async () => {
        try {
            const { projects: next } = await getProjects()
            setProjects(next)
        } catch (error) {
            console.error('Failed to load projects:', error)
        } finally {
            setIsLoading(false)
        }
    }, [])

    useEffect(() => {
        void refresh()
    }, [refresh])

    const remove = useCallback(async (id: string) => {
        let snapshot: ProjectListItemDto[] = []
        setProjects((current) => {
            snapshot = current
            return current.filter((p) => p.id !== id)
        })
        try {
            await deleteProject(id)
            toast.success('Session deleted')
        } catch (error) {
            setProjects(snapshot)
            toast.error(normalizeError(error).message || 'Failed to delete session')
        }
    }, [])

    return { projects, isLoading, refresh, remove }
}
```

- [ ] **Step 3: `model/use-editor.ts`**

```ts
import { useCallback, useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { normalizeError } from '@/shared/api/client/error-normalizer'
import {
    applyEdit,
    getProject,
    versionDownloadHref,
    type ProjectDto,
    type VersionDto,
} from '../api/client/services/project.service'

type UseEditorOptions = {
    onAfterEdit?: () => void | Promise<void>
}

export function useEditor(projectId: string, options: UseEditorOptions = {}) {
    const [project, setProject] = useState<ProjectDto | null>(null)
    const [versions, setVersions] = useState<VersionDto[]>([])
    const [activeVersionId, setActiveVersionId] = useState<string | null>(null)
    const [isLoading, setIsLoading] = useState(true)
    const [isEditing, setIsEditing] = useState(false)
    const [pendingPrompt, setPendingPrompt] = useState<string | null>(null)
    const [insufficientOpen, setInsufficientOpen] = useState(false)
    const [error, setError] = useState<string | null>(null)

    const load = useCallback(async () => {
        try {
            const { project: p, versions: v } = await getProject(projectId)
            setProject(p)
            setVersions(v)
            setActiveVersionId((current) => {
                if (current && v.some((x) => x.id === current)) return current
                const latestCompleted = [...v].reverse().find((x) => x.status === 'completed')
                return latestCompleted?.id ?? v[0]?.id ?? null
            })
        } catch (err) {
            setError(normalizeError(err).message || 'Failed to load project')
        } finally {
            setIsLoading(false)
        }
    }, [projectId])

    useEffect(() => {
        void load()
    }, [load])

    const rootVersion = useMemo(
        () => versions.find((v) => v.parentVersionId === null) ?? null,
        [versions],
    )

    const activeVersion = useMemo(
        () => versions.find((v) => v.id === activeVersionId) ?? null,
        [versions, activeVersionId],
    )

    const canUndo = Boolean(activeVersion?.parentVersionId)

    const redoTarget = useMemo(() => {
        if (!activeVersionId) return null
        return (
            versions.find(
                (v) => v.parentVersionId === activeVersionId && v.status === 'completed',
            ) ?? null
        )
    }, [versions, activeVersionId])

    const undo = useCallback(() => {
        if (activeVersion?.parentVersionId) setActiveVersionId(activeVersion.parentVersionId)
    }, [activeVersion])

    const redo = useCallback(() => {
        if (redoTarget) setActiveVersionId(redoTarget.id)
    }, [redoTarget])

    const selectVersion = useCallback((id: string) => {
        setActiveVersionId(id)
    }, [])

    const sendPrompt = useCallback(
        async (prompt: string) => {
            const trimmed = prompt.trim()
            if (!trimmed || isEditing || !activeVersionId) return

            setIsEditing(true)
            setPendingPrompt(trimmed)
            try {
                const { version } = await applyEdit(projectId, trimmed, activeVersionId)
                setVersions((current) => [...current, version])
                setActiveVersionId(version.id)
                await options.onAfterEdit?.()
            } catch (err) {
                const message = normalizeError(err).message || 'Edit failed'
                if (message === 'Insufficient credits') {
                    setInsufficientOpen(true)
                } else {
                    toast.error(message)
                    await load() // pick up the failed version row for the chat
                }
            } finally {
                setPendingPrompt(null)
                setIsEditing(false)
            }
        },
        [projectId, activeVersionId, isEditing, load, options],
    )

    const download = useCallback(() => {
        if (!activeVersionId) return
        const link = document.createElement('a')
        link.href = versionDownloadHref(projectId, activeVersionId)
        link.rel = 'noopener'
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
    }, [projectId, activeVersionId])

    return {
        project,
        versions,
        rootVersion,
        activeVersion,
        activeVersionId,
        isLoading,
        isEditing,
        pendingPrompt,
        insufficientOpen,
        closeInsufficient: () => setInsufficientOpen(false),
        error,
        selectVersion,
        undo,
        redo,
        canUndo,
        canRedo: Boolean(redoTarget),
        sendPrompt,
        download,
    }
}
```

- [ ] **Step 4: `index.ts`**

```ts
export { useProjects } from './model/use-projects'
export { useEditor } from './model/use-editor'
export { createProject, versionDownloadHref } from './api/client/services/project.service'
export type { ProjectDto, ProjectListItemDto, VersionDto } from './api/client/services/project.service'
export { EditorSidebar } from './ui/editor-sidebar'
export { EditorWorkspace } from './ui/editor-workspace'
export { EditorChat } from './ui/editor-chat'
export { UploadDropzone } from './ui/upload-dropzone'
```

(The four `ui/` exports resolve after Task 8–9 create those files. If committing Task 7 standalone breaks tsc, keep the `ui` export lines commented and uncomment them in Task 8/9 — do NOT skip the verification.)

- [ ] **Step 5: Verify + commit**

```bash
npx tsc --noEmit -p tsconfig.json
npx eslint src/features/photo-editor
git add src/features/photo-editor
git commit -m "feat: photo-editor client service and hooks

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01V3Kn6gwZA9RvHiYcFqzndj"
```

---

### Task 8: Editor layout, upload page, sidebar

**Files:**
- Create: `src/app/(editor)/layout.tsx`
- Create: `src/app/(editor)/editor/page.tsx`
- Create: `src/features/photo-editor/ui/upload-dropzone.tsx`
- Create: `src/features/photo-editor/ui/editor-sidebar.tsx`
- Create: `src/views/editor-page/index.ts`
- Create: `src/views/editor-page/ui/editor-home-page.tsx`
- Modify: `src/features/photo-editor/index.ts` (uncomment/keep `ui` exports for these two components)

**Interfaces:**
- Consumes: Task 7 hooks/service, `useCreditBalance` from `@/features/credit-balance`, `Logo` from `@/shared/components/logo/logo`, `getSession`.
- Produces: `/editor` route (dark, auth-guarded) with upload-first empty state; `EditorSidebar` used again in Task 9; `UploadDropzone` with `onUploaded(projectId)`.

- [ ] **Step 1: `src/app/(editor)/layout.tsx`** (mirrors `(app)/layout.tsx`, adds `dark`, no SidebarLayout)

```tsx
import { redirect } from 'next/navigation'
import { getSession } from '@/shared/lib/auth/get-session'

import type { Metadata } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import '../globals.css'
import { Providers } from '../providers'

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] })
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] })

export const metadata: Metadata = {
    title: { default: 'Editor · UseSketch', template: '%s · UseSketch' },
    description: 'Edit photos by simply asking.',
    robots: { index: false, follow: false },
}

export default async function EditorLayout({
    children,
}: Readonly<{ children: React.ReactNode }>) {
    const session = await getSession()
    if (!session) redirect('/auth')

    return (
        <html lang="en" className="dark">
            <body
                className={`${geistSans.variable} ${geistMono.variable} antialiased bg-neutral-950 text-neutral-100`}
            >
                <Providers>{children}</Providers>
            </body>
        </html>
    )
}
```

- [ ] **Step 2: `ui/upload-dropzone.tsx`**

```tsx
'use client'

import { useCallback, useState } from 'react'
import { useDropzone, type FileRejection } from 'react-dropzone'
import { Upload, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { normalizeError } from '@/shared/api/client/error-normalizer'
import { createProject } from '../api/client/services/project.service'

const MAX_FILE_SIZE = 5 * 1024 * 1024

type UploadDropzoneProps = {
    onUploaded: (projectId: string) => void
}

export function UploadDropzone({ onUploaded }: UploadDropzoneProps) {
    const [isUploading, setIsUploading] = useState(false)

    const onDrop = useCallback(
        async (accepted: File[]) => {
            const file = accepted[0]
            if (!file || isUploading) return

            setIsUploading(true)
            try {
                const { project } = await createProject(file)
                onUploaded(project.id)
            } catch (error) {
                toast.error(normalizeError(error).message || 'Upload failed')
                setIsUploading(false)
            }
        },
        [isUploading, onUploaded],
    )

    const onDropRejected = useCallback((rejections: FileRejection[]) => {
        const error = rejections[0]?.errors?.[0]
        if (!error) return
        if (error.code === 'file-too-large') {
            toast.error('File too large (max 5MB)')
            return
        }
        if (error.code === 'file-invalid-type') {
            toast.error('Unsupported format. Use PNG or JPEG')
            return
        }
        toast.error(error.message)
    }, [])

    const dropzone = useDropzone({
        onDrop,
        onDropRejected,
        accept: { 'image/png': ['.png'], 'image/jpeg': ['.jpg', '.jpeg'] },
        multiple: false,
        maxSize: MAX_FILE_SIZE,
        disabled: isUploading,
    })

    return (
        <div
            {...dropzone.getRootProps()}
            data-testid="editor-upload-dropzone"
            className={`flex min-h-[280px] cursor-pointer flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed p-12 text-center transition-colors ${
                dropzone.isDragActive
                    ? 'border-neutral-400 bg-neutral-900'
                    : 'border-neutral-700 hover:bg-neutral-900/60'
            }`}
        >
            <input {...dropzone.getInputProps()} />
            {isUploading ? (
                <>
                    <Loader2 className="h-10 w-10 animate-spin text-neutral-400" />
                    <p className="text-sm text-neutral-400">Uploading...</p>
                </>
            ) : (
                <>
                    <Upload className="h-10 w-10 text-neutral-500" />
                    <div>
                        <p className="text-lg font-medium">Drop a photo here</p>
                        <p className="mt-1 text-sm text-neutral-400">
                            or click to choose · PNG, JPEG (max 5MB)
                        </p>
                    </div>
                </>
            )}
        </div>
    )
}
```

- [ ] **Step 3: `ui/editor-sidebar.tsx`**

```tsx
'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Plus, Trash2, UserCog, Zap } from 'lucide-react'
import { Logo } from '@/shared/components/logo/logo'
import { useProjects } from '../model/use-projects'

type EditorSidebarProps = {
    activeProjectId?: string
    balance: number
}

export function EditorSidebar({ activeProjectId, balance }: EditorSidebarProps) {
    const router = useRouter()
    const { projects, isLoading, remove } = useProjects()
    const [confirmingId, setConfirmingId] = useState<string | null>(null)

    const handleDelete = async (id: string) => {
        setConfirmingId(null)
        await remove(id)
        if (id === activeProjectId) router.push('/editor')
    }

    return (
        <aside
            className="flex h-screen w-64 shrink-0 flex-col border-r border-neutral-800 bg-neutral-950"
            data-testid="editor-sidebar"
        >
            <div className="flex items-center gap-2 px-4 py-4">
                <Logo width={24} height={24} />
                <span className="text-sm font-semibold">UseSketch</span>
            </div>

            <div className="px-3">
                <Link
                    href="/editor"
                    className="flex items-center gap-2 rounded-lg border border-neutral-700 px-3 py-2 text-sm font-medium hover:bg-neutral-900"
                    data-testid="editor-new-edit"
                >
                    <Plus className="h-4 w-4" /> New edit
                </Link>
            </div>

            <div className="mt-4 flex-1 overflow-y-auto px-3">
                <p className="px-1 pb-2 text-xs uppercase tracking-widest text-neutral-500">
                    Sessions
                </p>
                {isLoading && <p className="px-1 text-sm text-neutral-500">Loading...</p>}
                {!isLoading && projects.length === 0 && (
                    <p className="px-1 text-sm text-neutral-500">No sessions yet</p>
                )}
                <ul className="space-y-1">
                    {projects.map((project) => (
                        <li key={project.id} className="group relative" data-testid="editor-session">
                            <Link
                                href={`/editor/${project.id}`}
                                className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-neutral-900 ${
                                    project.id === activeProjectId ? 'bg-neutral-900' : ''
                                }`}
                            >
                                <span className="h-8 w-8 shrink-0 overflow-hidden rounded bg-neutral-800">
                                    {project.thumbnailUrl && (
                                        <img
                                            src={project.thumbnailUrl}
                                            alt=""
                                            className="h-full w-full object-cover"
                                        />
                                    )}
                                </span>
                                <span className="truncate">{project.name}</span>
                            </Link>
                            {confirmingId === project.id ? (
                                <span className="absolute right-1 top-1.5 flex gap-1 text-xs">
                                    <button
                                        type="button"
                                        onClick={() => setConfirmingId(null)}
                                        className="rounded bg-neutral-800 px-1.5 py-0.5"
                                    >
                                        No
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleDelete(project.id)}
                                        className="rounded bg-rose-600 px-1.5 py-0.5 text-white"
                                        data-testid="session-delete-confirm"
                                    >
                                        Yes
                                    </button>
                                </span>
                            ) : (
                                <button
                                    type="button"
                                    aria-label="Delete session"
                                    onClick={() => setConfirmingId(project.id)}
                                    className="absolute right-1 top-1.5 hidden rounded p-1 text-neutral-500 hover:text-rose-500 group-hover:block"
                                    data-testid="session-delete"
                                >
                                    <Trash2 className="h-3.5 w-3.5" />
                                </button>
                            )}
                        </li>
                    ))}
                </ul>
            </div>

            <div className="space-y-2 border-t border-neutral-800 p-3">
                <div className="flex items-center justify-between px-1 text-sm">
                    <span className="text-neutral-400">Credits</span>
                    <span className="flex items-center gap-1 font-semibold" data-testid="editor-credits">
                        <Zap className="h-4 w-4 text-amber-400" /> {balance}
                    </span>
                </div>
                <Link
                    href="/wallet"
                    className="block rounded-lg bg-neutral-100 px-3 py-2 text-center text-sm font-semibold text-neutral-900 hover:bg-white"
                >
                    Buy credits
                </Link>
                <Link
                    href="/account"
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-neutral-400 hover:bg-neutral-900"
                >
                    <UserCog className="h-4 w-4" /> Account
                </Link>
            </div>
        </aside>
    )
}
```

- [ ] **Step 4: `views/editor-page/ui/editor-home-page.tsx` + `index.ts` + route page**

`editor-home-page.tsx`:

```tsx
'use client'

import { useRouter } from 'next/navigation'
import { useCreditBalance } from '@/features/credit-balance'
import { EditorSidebar, UploadDropzone } from '@/features/photo-editor'

export const EditorHomePage = () => {
    const router = useRouter()
    const { balance } = useCreditBalance()

    return (
        <div className="flex min-h-screen">
            <EditorSidebar balance={balance} />
            <main className="flex flex-1 items-center justify-center p-8">
                <div className="w-full max-w-xl space-y-8">
                    <div className="space-y-2 text-center">
                        <h1 className="text-3xl font-semibold text-balance">
                            Edit photos by simply asking.
                        </h1>
                        <p className="text-neutral-400">
                            Upload a photo, describe the change, and let AI edit it for you.
                        </p>
                    </div>
                    <UploadDropzone onUploaded={(id) => router.push(`/editor/${id}`)} />
                    <div className="text-center text-xs text-neutral-500">
                        Try: “Remove the person in the background” · “Make the sky more
                        dramatic” · “Make this look like golden hour”
                    </div>
                </div>
            </main>
        </div>
    )
}
```

`src/views/editor-page/index.ts`:

```ts
export { EditorHomePage } from './ui/editor-home-page'
export { EditorWorkspacePage } from './ui/editor-workspace-page'
```

(second export lands in Task 9 — comment it until then if tsc complains)

`src/app/(editor)/editor/page.tsx`:

```tsx
import { EditorHomePage } from '@/views/editor-page'

export default function EditorRoutePage() {
    return <EditorHomePage />
}
```

- [ ] **Step 5: Verify + commit**

```bash
npx tsc --noEmit -p tsconfig.json
npx eslint "src/app/(editor)" src/features/photo-editor src/views/editor-page
```

Manual: dev server → unauth `curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' http://localhost:3000/editor` → `307 .../auth`; authed GET `/editor` → 200; upload via UI or curl already covered.

```bash
git add "src/app/(editor)" src/features/photo-editor src/views/editor-page
git commit -m "feat: editor route group with dark layout, upload page, sidebar

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01V3Kn6gwZA9RvHiYcFqzndj"
```

---

### Task 9: Workspace + chat UI

**Files:**
- Create: `src/features/photo-editor/ui/editor-workspace.tsx`
- Create: `src/features/photo-editor/ui/editor-chat.tsx`
- Create: `src/views/editor-page/ui/editor-workspace-page.tsx`
- Create: `src/app/(editor)/editor/[projectId]/page.tsx`
- Modify: `src/features/photo-editor/index.ts`, `src/views/editor-page/index.ts` (final exports)

**Interfaces:**
- Consumes: `useEditor`, `useProjects`, `useCreditBalance`, `EDIT_COST_CREDITS`, `GENERATION_STYLES` from `@/shared/config/generation-styles`, `react-compare-slider`, Task 8 `EditorSidebar`.
- Produces: `/editor/[projectId]` workspace route.

- [ ] **Step 1: `ui/editor-workspace.tsx`**

```tsx
'use client'

import { useState } from 'react'
import {
    Download,
    Minus,
    Plus,
    Redo2,
    RotateCcw,
    Undo2,
} from 'lucide-react'
import { ReactCompareSlider, ReactCompareSliderImage } from 'react-compare-slider'
import type { VersionDto } from '../api/client/services/project.service'

type EditorWorkspaceProps = {
    versions: VersionDto[]
    rootVersion: VersionDto | null
    activeVersion: VersionDto | null
    onSelectVersion: (id: string) => void
    onUndo: () => void
    onRedo: () => void
    canUndo: boolean
    canRedo: boolean
    onDownload: () => void
}

const ZOOM_LEVELS = [0.5, 0.75, 1, 1.5, 2]

export function EditorWorkspace({
    versions,
    rootVersion,
    activeVersion,
    onSelectVersion,
    onUndo,
    onRedo,
    canUndo,
    canRedo,
    onDownload,
}: EditorWorkspaceProps) {
    const [view, setView] = useState<'edited' | 'original' | 'compare'>('edited')
    const [zoomIndex, setZoomIndex] = useState(2)

    const completed = versions.filter((v) => v.status === 'completed')
    const isRootActive = activeVersion?.id === rootVersion?.id
    const shownUrl =
        view === 'original' ? rootVersion?.imageUrl : activeVersion?.imageUrl
    const zoom = ZOOM_LEVELS[zoomIndex]

    const versionLabel = (v: VersionDto) => {
        const index = completed.findIndex((x) => x.id === v.id)
        return index <= 0 ? 'Original' : `Edit ${index}`
    }

    return (
        <section className="flex min-w-0 flex-1 flex-col" data-testid="editor-workspace">
            <div className="flex flex-wrap items-center gap-2 border-b border-neutral-800 px-4 py-2">
                <div className="flex rounded-lg border border-neutral-700 p-0.5 text-xs">
                    {(['edited', 'original', 'compare'] as const).map((mode) => (
                        <button
                            key={mode}
                            type="button"
                            onClick={() => setView(mode)}
                            disabled={mode !== 'edited' && isRootActive}
                            className={`rounded-md px-3 py-1 capitalize disabled:opacity-40 ${
                                view === mode ? 'bg-neutral-100 text-neutral-900' : ''
                            }`}
                        >
                            {mode === 'compare' ? 'Before / After' : mode}
                        </button>
                    ))}
                </div>

                <div className="ml-auto flex items-center gap-1">
                    <button type="button" aria-label="Zoom out" onClick={() => setZoomIndex((i) => Math.max(0, i - 1))} className="rounded p-1.5 hover:bg-neutral-900"><Minus className="h-4 w-4" /></button>
                    <span className="w-12 text-center text-xs text-neutral-400">{Math.round(zoom * 100)}%</span>
                    <button type="button" aria-label="Zoom in" onClick={() => setZoomIndex((i) => Math.min(ZOOM_LEVELS.length - 1, i + 1))} className="rounded p-1.5 hover:bg-neutral-900"><Plus className="h-4 w-4" /></button>
                    <button type="button" aria-label="Reset zoom" onClick={() => setZoomIndex(2)} className="rounded p-1.5 hover:bg-neutral-900"><RotateCcw className="h-4 w-4" /></button>
                    <span className="mx-1 h-5 w-px bg-neutral-800" />
                    <button type="button" aria-label="Undo" onClick={onUndo} disabled={!canUndo} className="rounded p-1.5 hover:bg-neutral-900 disabled:opacity-40" data-testid="editor-undo"><Undo2 className="h-4 w-4" /></button>
                    <button type="button" aria-label="Redo" onClick={onRedo} disabled={!canRedo} className="rounded p-1.5 hover:bg-neutral-900 disabled:opacity-40" data-testid="editor-redo"><Redo2 className="h-4 w-4" /></button>
                    <span className="mx-1 h-5 w-px bg-neutral-800" />
                    <button type="button" onClick={onDownload} className="flex items-center gap-1.5 rounded-lg bg-neutral-100 px-3 py-1.5 text-xs font-semibold text-neutral-900 hover:bg-white" data-testid="editor-download">
                        <Download className="h-3.5 w-3.5" /> Download
                    </button>
                </div>
            </div>

            <div className="flex flex-1 items-center justify-center overflow-auto bg-neutral-900/60 p-6">
                {view === 'compare' && rootVersion?.imageUrl && activeVersion?.imageUrl ? (
                    <div className="max-h-full w-full max-w-3xl overflow-hidden rounded-xl border border-neutral-800">
                        <ReactCompareSlider
                            itemOne={<ReactCompareSliderImage src={rootVersion.imageUrl} alt="Original" />}
                            itemTwo={<ReactCompareSliderImage src={activeVersion.imageUrl} alt="Edited" />}
                        />
                    </div>
                ) : shownUrl ? (
                    <img
                        src={shownUrl}
                        alt="Active version"
                        style={{ transform: `scale(${zoom})` }}
                        className="max-h-full max-w-full rounded-xl object-contain transition-transform"
                        data-testid="editor-active-image"
                    />
                ) : (
                    <p className="text-sm text-neutral-500">No image yet</p>
                )}
            </div>

            <div className="border-t border-neutral-800 px-4 py-3">
                <div className="flex items-center gap-3 overflow-x-auto" data-testid="editor-filmstrip">
                    {completed.map((version, index) => (
                        <div key={version.id} className="flex shrink-0 items-center gap-3">
                            {index > 0 && <span className="text-neutral-600">→</span>}
                            <button
                                type="button"
                                onClick={() => onSelectVersion(version.id)}
                                className={`w-16 overflow-hidden rounded-lg border-2 text-left ${
                                    version.id === activeVersion?.id
                                        ? 'border-neutral-100'
                                        : 'border-transparent opacity-70 hover:opacity-100'
                                }`}
                                title={version.prompt ?? 'Original upload'}
                            >
                                {version.imageUrl && (
                                    <img src={version.imageUrl} alt="" className="aspect-square w-full object-cover" />
                                )}
                                <span className="block truncate px-1 py-0.5 text-[10px] text-neutral-400">
                                    {versionLabel(version)}
                                </span>
                            </button>
                        </div>
                    ))}
                </div>
                {activeVersion && !isRootActive && (
                    <p className="mt-1 text-[11px] text-neutral-500">
                        Next prompt continues from “{versionLabel(activeVersion)}”.
                    </p>
                )}
            </div>
        </section>
    )
}
```

- [ ] **Step 2: `ui/editor-chat.tsx`**

```tsx
'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ChevronDown, Loader2, Send } from 'lucide-react'
import { EDIT_COST_CREDITS } from '@/shared/config/edit-pricing.config'
import { GENERATION_STYLES } from '@/shared/config/generation-styles'
import type { VersionDto } from '../api/client/services/project.service'

const QUICK_CHIPS: Array<{ label: string; prompt: string }> = [
    { label: 'Remove background', prompt: 'Remove the background and replace it with a clean white background' },
    { label: 'Improve lighting', prompt: 'Improve the lighting: balanced exposure, natural tones' },
    { label: 'Make cinematic', prompt: 'Make the photo look cinematic with a filmic color grade' },
    { label: 'Remove object', prompt: 'Remove the most distracting object in the background' },
    { label: 'Change background', prompt: 'Replace the background with a sunny beach' },
    { label: 'Enhance quality', prompt: 'Enhance overall quality, sharpness and detail' },
]

type EditorChatProps = {
    versions: VersionDto[]
    pendingPrompt: string | null
    isEditing: boolean
    canAfford: boolean
    insufficientOpen: boolean
    onCloseInsufficient: () => void
    onSend: (prompt: string) => void
}

export function EditorChat({
    versions,
    pendingPrompt,
    isEditing,
    canAfford,
    insufficientOpen,
    onCloseInsufficient,
    onSend,
}: EditorChatProps) {
    const [input, setInput] = useState('')
    const [stylesOpen, setStylesOpen] = useState(false)
    const scrollRef = useRef<HTMLDivElement>(null)

    const edits = versions.filter((v) => v.parentVersionId !== null)

    useEffect(() => {
        scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight })
    }, [edits.length, pendingPrompt])

    const submit = () => {
        const prompt = input.trim()
        if (!prompt || isEditing) return
        setInput('')
        onSend(prompt)
    }

    return (
        <section className="flex h-screen w-96 shrink-0 flex-col border-l border-neutral-800" data-testid="editor-chat">
            <div className="border-b border-neutral-800 px-4 py-3">
                <h2 className="text-sm font-semibold">AI editing</h2>
            </div>

            <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
                {edits.length === 0 && !pendingPrompt && (
                    <p className="text-sm text-neutral-500">
                        Tell AI what you want to change on this photo.
                    </p>
                )}

                {edits.map((version) => (
                    <div key={version.id} className="space-y-2" data-testid="chat-turn">
                        <div className="ml-8 rounded-2xl rounded-br-sm bg-neutral-800 px-3 py-2 text-sm">
                            {version.prompt}
                        </div>
                        {version.status === 'completed' && (
                            <div className="mr-8 space-y-2 rounded-2xl rounded-bl-sm bg-neutral-900 px-3 py-2 text-sm text-neutral-300">
                                <p>Done. Applied: {version.prompt}</p>
                                {version.imageUrl && (
                                    <img src={version.imageUrl} alt="" className="max-h-40 rounded-lg" />
                                )}
                            </div>
                        )}
                        {version.status === 'failed' && (
                            <div className="mr-8 rounded-2xl rounded-bl-sm bg-rose-950/60 px-3 py-2 text-sm text-rose-300">
                                <p>Edit failed: {version.errorMessage ?? 'unknown error'}</p>
                                <p className="mt-1 text-xs text-rose-400/80">
                                    Your credits were not charged.
                                </p>
                            </div>
                        )}
                    </div>
                ))}

                {pendingPrompt && (
                    <div className="space-y-2">
                        <div className="ml-8 rounded-2xl rounded-br-sm bg-neutral-800 px-3 py-2 text-sm">
                            {pendingPrompt}
                        </div>
                        <div className="mr-8 flex items-center gap-2 rounded-2xl rounded-bl-sm bg-neutral-900 px-3 py-2 text-sm text-neutral-400">
                            <Loader2 className="h-4 w-4 animate-spin" /> Editing your image...
                        </div>
                    </div>
                )}
            </div>

            <div className="space-y-3 border-t border-neutral-800 p-4">
                <div className="flex flex-wrap gap-1.5">
                    {QUICK_CHIPS.map((chip) => (
                        <button
                            key={chip.label}
                            type="button"
                            disabled={isEditing}
                            onClick={() => onSend(chip.prompt)}
                            className="rounded-full border border-neutral-700 px-2.5 py-1 text-xs text-neutral-300 hover:bg-neutral-900 disabled:opacity-40"
                            data-testid="chat-chip"
                        >
                            {chip.label}
                        </button>
                    ))}
                    <button
                        type="button"
                        onClick={() => setStylesOpen((v) => !v)}
                        className="flex items-center gap-1 rounded-full border border-neutral-700 px-2.5 py-1 text-xs text-neutral-300 hover:bg-neutral-900"
                        data-testid="chat-styles-toggle"
                    >
                        Styles <ChevronDown className={`h-3 w-3 transition ${stylesOpen ? 'rotate-180' : ''}`} />
                    </button>
                </div>

                {stylesOpen && (
                    <div className="flex flex-wrap gap-1.5" data-testid="chat-style-chips">
                        {GENERATION_STYLES.map((style) => (
                            <button
                                key={style.id}
                                type="button"
                                disabled={isEditing}
                                onClick={() => onSend(style.prompt)}
                                className="rounded-full border border-neutral-800 bg-neutral-900 px-2.5 py-1 text-xs text-neutral-400 hover:text-neutral-100 disabled:opacity-40"
                            >
                                {style.label}
                            </button>
                        ))}
                    </div>
                )}

                <div className="flex items-end gap-2">
                    <textarea
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault()
                                submit()
                            }
                        }}
                        rows={2}
                        maxLength={1000}
                        placeholder="Describe what you want to change..."
                        className="flex-1 resize-none rounded-xl border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm outline-none placeholder:text-neutral-500 focus:border-neutral-500"
                        data-testid="chat-input"
                    />
                    <button
                        type="button"
                        onClick={submit}
                        disabled={isEditing || !input.trim() || !canAfford}
                        className="flex items-center gap-1.5 rounded-xl bg-neutral-100 px-3 py-2 text-xs font-semibold text-neutral-900 hover:bg-white disabled:opacity-40"
                        data-testid="chat-send"
                    >
                        {isEditing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                        Edit image · {EDIT_COST_CREDITS} credits
                    </button>
                </div>
                {!canAfford && (
                    <p className="text-xs text-amber-400">
                        Not enough credits. <Link href="/wallet" className="underline">Buy credits</Link>
                    </p>
                )}
            </div>

            {insufficientOpen && (
                <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4" data-testid="insufficient-modal">
                    <div className="w-full max-w-sm rounded-2xl border border-neutral-800 bg-neutral-950 p-6">
                        <p className="text-base font-semibold">Not enough credits</p>
                        <p className="mt-1 text-sm text-neutral-400">
                            You don&apos;t have enough credits to create this edit.
                        </p>
                        <div className="mt-4 flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={onCloseInsufficient}
                                className="rounded-lg border border-neutral-700 px-3 py-1.5 text-sm"
                            >
                                Close
                            </button>
                            <Link
                                href="/wallet"
                                className="rounded-lg bg-neutral-100 px-3 py-1.5 text-sm font-semibold text-neutral-900"
                            >
                                Buy credits
                            </Link>
                        </div>
                    </div>
                </div>
            )}
        </section>
    )
}
```

- [ ] **Step 3: `views/editor-page/ui/editor-workspace-page.tsx` + route**

```tsx
'use client'

import { useCreditBalance } from '@/features/credit-balance'
import {
    EditorChat,
    EditorSidebar,
    EditorWorkspace,
    useEditor,
} from '@/features/photo-editor'
import { EDIT_COST_CREDITS } from '@/shared/config/edit-pricing.config'

type EditorWorkspacePageProps = {
    projectId: string
}

export const EditorWorkspacePage = ({ projectId }: EditorWorkspacePageProps) => {
    const { balance, refreshBalance } = useCreditBalance()
    const editor = useEditor(projectId, { onAfterEdit: refreshBalance })

    if (editor.error) {
        return (
            <div className="flex min-h-screen items-center justify-center text-sm text-neutral-400">
                {editor.error}
            </div>
        )
    }

    return (
        <div className="flex min-h-screen">
            <EditorSidebar activeProjectId={projectId} balance={balance} />
            {editor.isLoading ? (
                <div className="flex flex-1 items-center justify-center text-sm text-neutral-500">
                    Loading...
                </div>
            ) : (
                <>
                    <EditorWorkspace
                        versions={editor.versions}
                        rootVersion={editor.rootVersion}
                        activeVersion={editor.activeVersion}
                        onSelectVersion={editor.selectVersion}
                        onUndo={editor.undo}
                        onRedo={editor.redo}
                        canUndo={editor.canUndo}
                        canRedo={editor.canRedo}
                        onDownload={editor.download}
                    />
                    <EditorChat
                        versions={editor.versions}
                        pendingPrompt={editor.pendingPrompt}
                        isEditing={editor.isEditing}
                        canAfford={balance >= EDIT_COST_CREDITS}
                        insufficientOpen={editor.insufficientOpen}
                        onCloseInsufficient={editor.closeInsufficient}
                        onSend={editor.sendPrompt}
                    />
                </>
            )}
        </div>
    )
}
```

`src/app/(editor)/editor/[projectId]/page.tsx`:

```tsx
import { EditorWorkspacePage } from '@/views/editor-page'

export default async function EditorProjectRoutePage({
    params,
}: {
    params: Promise<{ projectId: string }>
}) {
    const { projectId } = await params
    return <EditorWorkspacePage projectId={projectId} />
}
```

Finalize `src/features/photo-editor/index.ts` and `src/views/editor-page/index.ts` exports (uncomment everything from Tasks 7–8).

- [ ] **Step 4: Verify + manual smoke + commit**

```bash
npx tsc --noEmit -p tsconfig.json
npx eslint src/features/photo-editor src/views/editor-page "src/app/(editor)"
```

Manual on the dev server with the seeded user: upload → workspace opens; send "Make it a watercolor painting" → pending bubble → new version appears in filmstrip and chat, balance −10; select Original → "Continue from here" note; Before/After slider works; Download saves a file; failed edit renders the rose bubble (simulate by temporarily breaking `GEMINI_API_KEY` — optional).

```bash
git add src/features/photo-editor src/views/editor-page "src/app/(editor)"
git commit -m "feat: editor workspace and chat UI

Three-pane dark editor: version filmstrip with continue-from, before/after
slider, zoom, undo/redo over the version chain, chat derived from versions
with cost badge, quick chips + style chips, insufficient-credits modal.

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01V3Kn6gwZA9RvHiYcFqzndj"
```

---

### Task 10: e2e spec + full suite

**Files:**
- Create: `tests/e2e/specs/editor.spec.ts`

**Interfaces:**
- Consumes: `signIn` from `tests/e2e/support/auth.ts`, data-testids from Tasks 8–9 (`editor-upload-dropzone`, `editor-sidebar`, `editor-session`, `session-delete`, `session-delete-confirm`, `editor-workspace`, `editor-filmstrip`, `chat-input`, `chat-send`).

- [ ] **Step 1: Write `tests/e2e/specs/editor.spec.ts`**

```ts
import { expect, test } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { signIn } from '../support/auth'

const fixture = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    '../fixtures/editor-upload.png',
)

test.describe('Chat photo editor', () => {
    test('redirects to auth when signed out', async ({ page }) => {
        await page.goto('/editor')
        await expect(page).toHaveURL(/\/auth/)
    })

    test('upload opens the workspace and lists the session', async ({ page }) => {
        await signIn(page)
        await page.goto('/editor')

        await expect(page.locator('[data-testid="editor-upload-dropzone"]')).toBeVisible()

        await page
            .locator('[data-testid="editor-upload-dropzone"] input[type="file"]')
            .setInputFiles(fixture)

        await page.waitForURL(/\/editor\/[\w-]+/)

        await expect(page.locator('[data-testid="editor-workspace"]')).toBeVisible()
        await expect(page.locator('[data-testid="editor-filmstrip"]')).toContainText('Original')
        await expect(page.locator('[data-testid="chat-send"]')).toContainText('10 credits')
        await expect(page.locator('[data-testid="editor-session"]').first()).toBeVisible()
    })

    test('session can be deleted from the sidebar with confirmation', async ({ page }) => {
        await signIn(page)
        await page.goto('/editor')

        const sessions = page.locator('[data-testid="editor-session"]')
        const before = await sessions.count()
        test.skip(before === 0, 'needs at least one session (created by the upload test)')

        await sessions.first().hover()
        await sessions.first().locator('[data-testid="session-delete"]').click()
        await sessions.first().locator('[data-testid="session-delete-confirm"]').click()

        await expect(sessions).toHaveCount(before - 1)
    })
})
```

- [ ] **Step 2: Create the fixture**

```bash
mkdir -p tests/e2e/fixtures
node -e "require('sharp')({create:{width:640,height:480,channels:3,background:{r:120,g:150,b:100}}}).png().toFile('tests/e2e/fixtures/editor-upload.png').then(()=>console.log('ok'))"
```

- [ ] **Step 3: Run the editor spec, then the whole chromium suite**

```bash
pkill -9 -f "next dev"; npm run dev &   # wait for ready
npx playwright test -c tests/e2e/playwright.config.ts editor --project=chromium
npx playwright test -c tests/e2e/playwright.config.ts --project=chromium
```

Expected: editor spec 3/3; full suite all green (18 existing + 3 new). If `credits-consent`/`credit-purchase` flake on timing, rerun once before investigating.

- [ ] **Step 4: Commit**

```bash
git checkout -- playwright-report/ tests/e2e/test-results/.last-run.json 2>/dev/null
git add tests/e2e/specs/editor.spec.ts tests/e2e/fixtures/editor-upload.png
git commit -m "test(e2e): chat editor upload, workspace, session deletion

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01V3Kn6gwZA9RvHiYcFqzndj"
```

---

## Final verification (after all tasks)

```bash
npx tsc --noEmit -p tsconfig.json                              # clean
npx playwright test -c tests/e2e/playwright.config.ts --project=chromium   # all green
git status --porcelain                                          # only the maintainer's payment-WIP files remain modified
```

Manual walkthrough with `test@example.com`: `/editor` → upload → 2 sequential prompts ("make it watercolor", then "make it darker" — second must chain on the first) → select Original → send a prompt (branches) → undo/redo → download → delete session.
