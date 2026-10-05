import { expect, type Page } from '@playwright/test'
import path from 'node:path'

const fixture = path.resolve(process.cwd(), 'tests/e2e/fixtures/editor-upload.png')

export const projectIdFromUrl = (url: string) => new URL(url).pathname.split('/')[2]

/** New chat on /editor: attach the fixture, optionally type a request, send. Returns the project id. */
export async function startChat(page: Page, prompt?: string): Promise<string> {
    await page.goto('/editor')
    await page.locator('[data-testid="editor-upload-dropzone"] input[type="file"]').setInputFiles(fixture)
    await expect(page.locator('[data-testid="new-chat-photo"]')).toBeVisible()
    if (prompt) await page.locator('[data-testid="new-chat-prompt"]').fill(prompt)
    await page.locator('[data-testid="new-chat-send"]').click()
    await page.waitForURL(/\/editor\/[\w-]+\/chat/)
    return projectIdFromUrl(page.url())
}
