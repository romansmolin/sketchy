import { expect, test } from '@playwright/test'
import path from 'node:path'
import { signIn } from '../support/auth'
import { startChat } from '../support/editor'

const fixture = path.resolve(process.cwd(), 'tests/e2e/fixtures/editor-upload.png')

const projectIdFromUrl = (url: string) => url.split('/editor/')[1].split('/')[0]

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

        await startChat(page)

        await expect(page.locator('[data-testid="editor-workspace"]')).toBeVisible()
        await expect(page.locator('[data-testid="editor-filmstrip"]')).toContainText('Original')
        await expect(page.locator('[data-testid="chat-send"] [data-testid="price-tag"]')).toHaveAttribute('data-cost', '10')
        await expect(page.locator('[data-testid="editor-credits"]')).toBeVisible()
        await expect(page.locator('[data-testid="workspace-tab-chat"]')).toHaveAttribute(
            'aria-current',
            'page',
        )

        // The new session is listed in the sessions panel and marked as open.
        await expect(page.locator('[data-testid="session-row"] a[aria-current="page"]')).toBeVisible()
    })

    test('session can be deleted from the sessions list with confirmation', async ({ page }) => {
        await signIn(page)
        await page.goto('/editor')

        const panel = page.locator('[data-testid="sessions-panel"]')
        await expect(panel).toBeVisible()
        const sessions = panel.locator('[data-testid="session-row"]')
        await expect(sessions.first()).toBeVisible()
        const before = await sessions.count()
        expect(before).toBeGreaterThan(0)

        await sessions.first().hover()
        await sessions.first().locator('[data-testid="session-row-delete"]').click()
        await sessions.first().locator('[data-testid="session-row-delete-confirm"]').click()

        await expect(page.getByText('Session deleted')).toBeVisible()
        await expect(sessions).toHaveCount(before - 1)
    })

    test('a 400 Insufficient credits response opens the buy-credits modal', async ({ page }) => {
        await signIn(page)
        await startChat(page)
        await expect(page.locator('[data-testid="editor-workspace"]')).toBeVisible()

        const projectId = projectIdFromUrl(page.url())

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
        await startChat(page)
        await expect(page.locator('[data-testid="editor-workspace"]')).toBeVisible()

        const projectId = projectIdFromUrl(page.url())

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
        await expect(page.locator('[data-testid="chat-error"]')).toHaveCount(0)

        // The canvas must stay on the previous image — the text reply produced no
        // new version to switch to. This pins the active-version guard in
        // use-editor.ts (dropping it would regress this).
        await expect(activeImage).toBeVisible()
        expect(await activeImage.getAttribute('src')).toBe(srcBeforePrompt)

        await page.unroute('**/api/projects/*/edits')
        await page.request.delete(`/api/projects/${projectId}`)
    })

    test('AI Chat opens as an empty chat with the sessions on the right', async ({ page }) => {
        await signIn(page)
        await page.goto('/editor')
        await expect(page.locator('[data-testid="new-chat-prompt"]')).toBeVisible()
        await expect(page.locator('[data-testid="new-chat-send"]')).toBeDisabled()
        await expect(page.locator('[data-testid="new-chat-hint"]')).toContainText('Attach a photo')
        await expect(page.locator('[data-testid="sessions-panel"]')).toBeVisible()
    })

    test('photo + request opens the session and posts the first request once', async ({ page }) => {
        await signIn(page)
        const posts: string[] = []
        await page.route('**/api/projects/*/edits', async (route) => {
            posts.push(route.request().postDataJSON().prompt)
            await route.fulfill({ status: 400, json: { error: 'Insufficient credits' } })
        })

        await page.goto('/editor')
        await page.locator('[data-testid="editor-upload-dropzone"] input[type="file"]').setInputFiles(fixture)
        await page.locator('[data-testid="new-chat-prompt"]').fill('make the sky moody')
        await expect(page.locator('[data-testid="new-chat-send"]')).toContainText('10')
        // Enter sends.
        await page.locator('[data-testid="new-chat-prompt"]').press('Enter')
        await page.waitForURL(/\/editor\/[\w-]+\/chat/)
        const projectId = projectIdFromUrl(page.url())

        await expect.poll(() => posts).toEqual(['make the sky moody'])
        await expect(page).not.toHaveURL(/prompt=/)
        await page.reload()
        await expect(page.locator('[data-testid="editor-workspace"]')).toBeVisible()
        expect(posts).toHaveLength(1)

        await page.unroute('**/api/projects/*/edits')
        await page.request.delete(`/api/projects/${projectId}`)
    })

    test('photo only starts a free session without an edit request', async ({ page }) => {
        await signIn(page)
        let edits = 0
        await page.route('**/api/projects/*/edits', (route) => {
            edits += 1
            return route.fulfill({ status: 400, json: { error: 'unexpected' } })
        })
        await page.goto('/editor')
        await page.locator('[data-testid="editor-upload-dropzone"] input[type="file"]').setInputFiles(fixture)
        await page.locator('[data-testid="new-chat-prompt"]').fill('   ')
        await expect(page.locator('[data-testid="new-chat-send"]')).toContainText('Free')
        await page.locator('[data-testid="new-chat-send"]').click()
        await page.waitForURL(/\/editor\/[\w-]+\/chat$/)
        const projectId = projectIdFromUrl(page.url())
        await expect(page.locator('[data-testid="editor-workspace"]')).toBeVisible()
        expect(edits).toBe(0)
        await page.unroute('**/api/projects/*/edits')
        await page.request.delete(`/api/projects/${projectId}`)
    })

    test('the sessions panel switches sessions and deleting the open one returns to a new chat', async ({ page }) => {
        await signIn(page)
        const first = await startChat(page)
        const second = await startChat(page)

        const active = page.locator('[data-testid="session-row"] a[aria-current="page"]')
        await expect(active).toHaveAttribute('href', `/editor/${second}/chat`)
        await page.locator(`[data-testid="session-row"] a[href="/editor/${first}/chat"]`).click()
        await page.waitForURL(`**/editor/${first}/chat`)
        await expect(active).toHaveAttribute('href', `/editor/${first}/chat`)

        const row = page.locator('[data-testid="session-row"]', { has: page.locator(`a[href="/editor/${first}/chat"]`) })
        await row.hover()
        await row.locator('[data-testid="session-row-delete"]').click()
        await row.locator('[data-testid="session-row-delete-confirm"]').click()
        await page.waitForURL(/\/editor$/)

        await page.request.delete(`/api/projects/${second}`)
    })

    test('"New chat" on the empty chat asks for a photo instead of doing nothing', async ({ page }) => {
        await signIn(page)
        await page.goto('/editor')
        const chooser = page.waitForEvent('filechooser', { timeout: 5000 })
        await page.locator('[data-testid="sessions-panel"] [data-testid="sessions-new-chat"]').click()
        await chooser
        await expect(page).toHaveURL(/\/editor$/)
    })

    test('every paid chat action shows its price', async ({ page }) => {
        await signIn(page)
        const projectId = await startChat(page)

        const chips = page.locator('[data-testid="chat-chip"]')
        await expect(chips.first()).toBeVisible()
        for (const chip of await chips.all()) {
            await expect(chip.locator('[data-testid="price-tag"]')).toHaveAttribute('data-cost', '10')
        }
        await page.locator('[data-testid="chat-styles-toggle"]').click()
        const styles = page.locator('[data-testid="chat-style-chips"] button')
        await expect(styles.first()).toBeVisible()
        for (const style of await styles.all()) {
            await expect(style.locator('[data-testid="price-tag"]')).toHaveAttribute('data-cost', '10')
        }

        // A failed edit offers Retry, which is another paid edit.
        await page.route('**/api/projects/*/edits', (route) =>
            route.fulfill({
                status: 201,
                json: {
                    version: {
                        id: 'ver-failed',
                        projectId,
                        parentVersionId: 'ver-parent',
                        prompt: 'make it moody',
                        status: 'failed',
                        imageUrl: null,
                        errorMessage: 'Model error',
                        assistantNote: null,
                        costCredits: 0,
                        createdAt: new Date().toISOString(),
                    },
                },
            })
        )
        await page.locator('[data-testid="chat-input"]').fill('make it moody')
        await page.locator('[data-testid="chat-send"]').click()
        await expect(page.locator('[data-testid="chat-retry"] [data-testid="price-tag"]')).toHaveAttribute('data-cost', '10')

        await page.unroute('**/api/projects/*/edits')
        await page.request.delete(`/api/projects/${projectId}`)
    })

    test('on a phone the sessions open from a button', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 })
        await signIn(page)
        await page.goto('/editor')
        await expect(page.locator('[data-testid="sessions-panel"]')).toBeHidden()
        await page.locator('[data-testid="sessions-toggle"]').click()
        await expect(page.locator('[data-testid="sessions-sheet"]')).toBeVisible()
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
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
