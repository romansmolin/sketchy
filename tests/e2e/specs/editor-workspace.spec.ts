import { expect, test, type Page } from '@playwright/test'
import path from 'node:path'
import { signIn } from '../support/auth'
import { startChat } from '../support/editor'

const fixture = path.resolve(process.cwd(), 'tests/e2e/fixtures/editor-upload.png')

const projectIdFromUrl = (url: string) => url.split('/editor/')[1].split('/')[0]

async function createProject(page: Page): Promise<string> {
    return startChat(page)
}

test.describe('Project workspace', () => {
    test.describe.configure({ mode: 'serial' })

    test('switching Chat -> Canvas -> Chat keeps the project context', async ({ page }) => {
        await signIn(page)
        const projectId = await createProject(page)

        const projectName = page.locator('[data-testid="workspace-project-name"]')
        await expect(projectName).not.toBeEmpty()
        const name = await projectName.textContent()

        const chatTab = page.locator('[data-testid="workspace-tab-chat"]')
        const canvasTab = page.locator('[data-testid="workspace-tab-canvas"]')
        await expect(chatTab).toHaveAttribute('aria-current', 'page')
        await expect(page.locator('[data-testid="editor-chat"]')).toBeVisible()

        await canvasTab.click()
        await page.waitForURL(`**/editor/${projectId}/canvas`)
        await expect(canvasTab).toHaveAttribute('aria-current', 'page')
        await expect(projectName).toHaveText(name ?? '')

        await chatTab.click()
        await page.waitForURL(`**/editor/${projectId}/chat`)
        await expect(chatTab).toHaveAttribute('aria-current', 'page')
        await expect(projectName).toHaveText(name ?? '')
        await expect(page.locator('[data-testid="editor-workspace"]')).toBeVisible()

        await page.request.delete(`/api/projects/${projectId}`)
    })

    test('tabs identify the AI Chat and Canvas workspaces', async ({ page }) => {
        await signIn(page)
        const projectId = await createProject(page)

        await expect(page.locator('[data-testid="workspace-tab-chat"]')).toContainText('AI Chat')
        await expect(page.locator('[data-testid="workspace-tab-canvas"]')).toContainText('Canvas')

        await page.request.delete(`/api/projects/${projectId}`)
    })

    test('"Open in Canvas" hands the active version to the Canvas workspace', async ({ page }) => {
        await signIn(page)
        const projectId = await createProject(page)

        await expect(page.locator('[data-testid="editor-active-image"]')).toBeVisible()
        const openInCanvas = page.locator('[data-testid="chat-open-in-canvas"]')
        await expect(openInCanvas).toBeEnabled()
        await openInCanvas.click()

        // The Canvas page may strip `?add=<versionId>` once the image is added.
        await page.waitForURL((url) => url.pathname === `/editor/${projectId}/canvas`)
        await expect(page.locator('[data-testid="workspace-tab-canvas"]')).toHaveAttribute(
            'aria-current',
            'page',
        )

        await page.request.delete(`/api/projects/${projectId}`)
    })

    test('/editor/{id} redirects to the Chat tab', async ({ page }) => {
        await signIn(page)
        const projectId = await createProject(page)

        await page.goto(`/editor/${projectId}`)
        await page.waitForURL(`**/editor/${projectId}/chat`)
        await expect(page.locator('[data-testid="workspace-tab-chat"]')).toHaveAttribute(
            'aria-current',
            'page',
        )

        await page.request.delete(`/api/projects/${projectId}`)
    })

    test('an unknown project shows "Project not found" without workspace tabs', async ({ page }) => {
        await signIn(page)
        await page.goto('/editor/clzzzzzzzzzzzzzzzzzzzzzzzz/chat')

        await expect(page.locator('[data-testid="workspace-error"]')).toContainText(
            'Project not found',
        )
        await expect(page.locator('[data-testid="workspace-tab-chat"]')).toHaveCount(0)
        await expect(page.locator('[data-testid="workspace-tab-canvas"]')).toHaveCount(0)
    })
})
