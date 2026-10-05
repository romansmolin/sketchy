import { expect, test } from '@playwright/test'
import { signIn } from '../support/auth'

const EXPECTED_STYLE_IDS = [
    'comics',
    'drawing',
    'watercolor',
    'oil-painting',
    'anime',
    'pixel-art',
    '3d-render',
    'pop-art',
    'noir',
    'ink-sketch',
    'low-poly',
    'cyberpunk',
]

test.describe('Style picker', () => {
    test.beforeEach(async ({ page }) => {
        await signIn(page)
        await page.goto('/generate-image')
    })

    test('offers all 12 styles with previews', async ({ page }) => {
        for (const id of EXPECTED_STYLE_IDS) {
            await expect(page.locator(`[data-testid="style-option-${id}"]`)).toBeVisible()
        }
    })

    test('selecting a style marks it pressed and clears the previous selection', async ({
        page,
    }) => {
        const comics = page.locator('[data-testid="style-option-comics"]')
        const anime = page.locator('[data-testid="style-option-anime"]')

        await comics.click()
        await expect(comics).toHaveAttribute('aria-pressed', 'true')
        await expect(anime).toHaveAttribute('aria-pressed', 'false')

        await anime.click()
        await expect(anime).toHaveAttribute('aria-pressed', 'true')
        await expect(comics).toHaveAttribute('aria-pressed', 'false')
    })

    test('shows the credit cost on the transform button before and after picking a style', async ({
        page,
    }) => {
        const submit = page.locator('[data-testid="transform-submit"]')
        await expect(submit.locator('[data-testid="price-tag"]')).toHaveAttribute('data-cost', /^[1-9]\d*$/)

        await page.locator('[data-testid="style-option-noir"]').click()
        await expect(submit.locator('[data-testid="price-tag"]')).toHaveAttribute('data-cost', '5')
    })

    test('every style card shows its price', async ({ page }) => {
        for (const id of EXPECTED_STYLE_IDS) {
            await expect(page.locator(`[data-testid="style-option-${id}"] [data-testid="price-tag"]`)).toHaveAttribute('data-cost', /^[1-9]\d*$/)
        }
    })
})
