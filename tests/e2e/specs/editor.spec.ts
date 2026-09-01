import { expect, test } from '@playwright/test'
import path from 'node:path'
import { signIn } from '../support/auth'

const fixture = path.resolve(process.cwd(), 'tests/e2e/fixtures/editor-upload.png')

test.describe('Chat photo editor', () => {
    test.describe.configure({ mode: 'serial' })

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

        const sidebar = page.locator('[data-testid="editor-sidebar"]')
        await expect(sidebar).toBeVisible()
        await expect(sidebar).not.toContainText('Loading...')

        const sessions = page.locator('[data-testid="editor-session"]')
        const before = await sessions.count()
        expect(before).toBeGreaterThan(0)

        await sessions.first().hover()
        await sessions.first().locator('[data-testid="session-delete"]').click()
        await sessions.first().locator('[data-testid="session-delete-confirm"]').click()

        await expect(page.getByText('Session deleted')).toBeVisible()
        await expect(sessions).toHaveCount(before - 1)
    })

    test('a 400 Insufficient credits response opens the buy-credits modal', async ({ page }) => {
        await signIn(page)
        await page.goto('/editor')

        await page
            .locator('[data-testid="editor-upload-dropzone"] input[type="file"]')
            .setInputFiles(fixture)
        await page.waitForURL(/\/editor\/[\w-]+/)
        await expect(page.locator('[data-testid="editor-workspace"]')).toBeVisible()

        const projectId = page.url().split('/editor/')[1]

        // Stub the edit call so no paid model request is made.
        await page.route('**/api/projects/*/edits', (route) =>
            route.fulfill({
                status: 400,
                contentType: 'application/json',
                body: JSON.stringify({ error: 'Insufficient credits' }),
            }),
        )

        await page.locator('[data-testid="chat-input"]').fill('make the background purple')
        await page.locator('[data-testid="chat-send"]').click()

        await expect(page.locator('[data-testid="insufficient-modal"]')).toBeVisible()

        await page.unroute('**/api/projects/*/edits')
        await page.request.delete(`/api/projects/${projectId}`)
    })

    test('a text-only model reply renders as a neutral assistant note, not an error', async ({
        page,
    }) => {
        await signIn(page)
        await page.goto('/editor')

        await page
            .locator('[data-testid="editor-upload-dropzone"] input[type="file"]')
            .setInputFiles(fixture)
        await page.waitForURL(/\/editor\/[\w-]+/)
        await expect(page.locator('[data-testid="editor-workspace"]')).toBeVisible()

        const projectId = page.url().split('/editor/')[1]

        const activeImage = page.locator('[data-testid="editor-active-image"]')
        await expect(activeImage).toBeVisible()
        const srcBeforePrompt = await activeImage.getAttribute('src')

        await page.route('**/api/projects/*/edits', (route) =>
            route.fulfill({
                status: 201,
                contentType: 'application/json',
                body: JSON.stringify({
                    version: {
                        id: 'ver-text-reply',
                        projectId,
                        parentVersionId: 'ver-parent',
                        prompt: 'remove the person on the left',
                        status: 'failed',
                        imageUrl: null,
                        errorMessage: null,
                        assistantNote: 'Which person do you mean?',
                        costCredits: 10,
                        createdAt: new Date().toISOString(),
                    },
                }),
            }),
        )

        await page.locator('[data-testid="chat-input"]').fill('remove the person on the left')
        await page.locator('[data-testid="chat-send"]').click()

        const note = page.locator('[data-testid="chat-assistant-note"]')
        await expect(note).toBeVisible()
        await expect(note).toContainText('Which person do you mean?')
        await expect(note).toContainText('no credits were charged')
        await expect(page.locator('[data-testid="chat-retry"]')).toHaveCount(0)
        await expect(page.locator('.bg-rose-950\\/60')).toHaveCount(0)

        // The canvas must stay on the previous image — the text reply produced no
        // new version to switch to. This pins the active-version guard in
        // use-editor.ts (dropping it would regress this).
        await expect(activeImage).toBeVisible()
        expect(await activeImage.getAttribute('src')).toBe(srcBeforePrompt)

        await page.unroute('**/api/projects/*/edits')
        await page.request.delete(`/api/projects/${projectId}`)
    })

    test('a foreign or missing project is not distinguishable (404)', async ({ page }) => {
        await signIn(page)

        // Syntactically valid but non-existent id — a foreign/missing project must
        // never be a 200 or a 500.
        const response = await page.request.get(
            '/api/projects/clzzzzzzzzzzzzzzzzzzzzzzzz',
        )
        expect(response.status()).toBe(404)
    })
})
