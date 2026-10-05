import { expect, test, type Page } from '@playwright/test'
import path from 'node:path'
import { signIn } from '../support/auth'
import { startChat } from '../support/editor'

const fixture = path.resolve(process.cwd(), 'tests/e2e/fixtures/editor-upload.png')

const createdProjectIds: string[] = []

const projectIdFromUrl = (url: string) => new URL(url).pathname.split('/')[2]

async function uploadFrom(page: Page, listPath: '/canvas', tab: 'canvas') {
    await page.goto(listPath)
    await page.locator('[data-testid="editor-upload-dropzone"] input[type="file"]').setInputFiles(fixture)
    await page.waitForURL(new RegExp(`/editor/[\\w-]+/${tab}`))
    const projectId = projectIdFromUrl(page.url())
    createdProjectIds.push(projectId)
    return projectId
}

test.describe('Sidebar navigation', () => {
    test.afterEach(async ({ page }) => {
        for (const id of createdProjectIds.splice(0)) {
            await page.request.delete(`/api/projects/${id}`)
        }
    })

    test('menu is split into Create / Library / Account groups', async ({ page }) => {
        await signIn(page)
        await page.goto('/gallery')

        const sidebar = page.locator('[data-sidebar="sidebar"]')
        for (const label of ['Create', 'Social tools', 'Library', 'Account']) {
            await expect(sidebar.locator('[data-sidebar="group-label"]', { hasText: label })).toBeVisible()
        }
        await expect(page.locator('[data-testid="nav-ai-chat"]')).toHaveText('AI Chat')
        await expect(page.locator('[data-testid="nav-canvas"]')).toHaveText('Editor')
    })

    test('Canvas entry opens its own list and new designs open in the Canvas workspace', async ({ page }) => {
        await signIn(page)
        await page.locator('[data-testid="nav-canvas"]').click()
        await page.waitForURL(/\/canvas$/)
        await expect(page.locator('[data-testid="canvas-home"]')).toBeVisible()
        await expect(page.locator('[data-testid="nav-canvas"]')).toHaveAttribute('data-active', 'true')

        const projectId = await uploadFrom(page, '/canvas', 'canvas')

        await expect(page.locator('[data-testid="nav-canvas"]')).toHaveAttribute('data-active', 'true')
        await expect(page.locator('[data-testid="nav-ai-chat"]')).toHaveAttribute('data-active', 'false')
        await expect(page.locator('[data-testid="workspace-back"]')).toHaveAttribute('href', '/canvas')

        await page.goto('/canvas')
        await expect(
            page.locator(`[data-testid="session-row"] a[href="/editor/${projectId}/canvas"]`),
        ).toBeVisible()
    })

    test('AI Chat entry stays active inside a project chat, with the sessions on screen', async ({ page }) => {
        await signIn(page)
        createdProjectIds.push(await startChat(page))

        await expect(page.locator('[data-testid="nav-ai-chat"]')).toHaveAttribute('data-active', 'true')
        await expect(page.locator('[data-testid="nav-canvas"]')).toHaveAttribute('data-active', 'false')
        // No back link on the chat tab: the sessions panel replaces it.
        await expect(page.locator('[data-testid="workspace-back"]')).toHaveCount(0)
        await expect(page.locator('[data-testid="sessions-panel"]')).toBeVisible()
    })

    test('sidebar collapses to icons and expands back', async ({ page }) => {
        await signIn(page)
        await page.goto('/gallery')

        const wrapper = page.locator('[data-slot="sidebar"][data-state]')
        await expect(wrapper).toHaveAttribute('data-state', 'expanded')
        await page.locator('[data-testid="sidebar-toggle"]').click()
        await expect(wrapper).toHaveAttribute('data-state', 'collapsed')
        await page.locator('[data-testid="sidebar-toggle"]').click()
        await expect(wrapper).toHaveAttribute('data-state', 'expanded')
    })

    test('Social tools open their start screens and stay highlighted', async ({ page }) => {
        await signIn(page)
        for (const tool of ['meme', 'thumbnail', 'banner', 'formats']) {
            await page.locator(`[data-testid="nav-tool-${tool}"]`).click()
            await page.waitForURL(new RegExp(`/tools/${tool}$`))
            await expect(page.locator(`[data-testid="social-tool-start"][data-tool="${tool}"]`)).toBeVisible()
            await expect(page.locator('[data-testid="social-tool-pricing"]')).toContainText('⚡')
            await expect(page.locator(`[data-testid="nav-tool-${tool}"]`)).toHaveAttribute('data-active', 'true')
        }
    })
})
