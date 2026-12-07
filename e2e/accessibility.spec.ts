import { test, expect, Page } from '@playwright/test';
import { registerWith, loginWith, createClubWith } from './helper';
import { randomUUID } from 'node:crypto'
import AxeBuilder from '@axe-core/playwright'

const themes = ['light', 'dark'] as const

const pages = [
    { name: 'home page', url: '/home' },
    { name: 'books page', url: '/books' },
    { name: 'club creation page', url: '/create' },
    { name: 'main settings page', url: '/settings' },
];

const gotoCycleHistory = async (page: Page) => {
    await page.getByRole('tab', { name: 'History' }).click({ force: true })
}

const createCycle = async (page: Page) => {
    await gotoCycleHistory(page)
    await page.getByRole('button', { name: 'Create new cycle' }).click({ force: true })
    await page.getByRole('dialog').getByRole('button', { name: 'Create', exact: true }).click({ force: true })
    await page.getByRole('tab', { name: 'Home' }).click({ force: true })
    await expect(page.getByTestId('progress-card')).toBeVisible()
}

const testAccessibility = async (page: Page, theme: 'light' | 'dark', url: string) => {
    await page.addInitScript((theme) => {
        localStorage.setItem('theme', theme)
    }, theme)

    await page.goto(url)

    await expect(page.locator('html')).toHaveClass(
        theme === 'dark' ? /\bdark\b/ : /^(?!.*\bdark\b)/
    )

    const results = await new AxeBuilder({ page }).analyze()

    await test.info().attach(`axe-results-${theme}.json`, {
        body: JSON.stringify(results, null, 2),
        contentType: 'application/json',
    })

    const formattedViolations = results.violations.map((violation) => ({
        id: violation.id,
        impact: violation.impact,
        description: violation.description,
        helpUrl: violation.helpUrl,
        nodes: violation.nodes.map((node) => ({
            target: node.target,
            html: node.html,
            failureSummary: node.failureSummary,
        })),
    }))

    expect(formattedViolations, `Accessibility violations found in ${theme} mode`).toEqual([])
}

test.describe('page accessibility', () => {
    let clubId: string

    test.beforeEach(async ({ page }) => {
        const suffix = randomUUID()
        
        const username = `user_${suffix}`
        const password = 'E2ePassword123'
        const clubName = `CycleProgressTest_${suffix}`

        await registerWith(page, username, password)
        const token = await loginWith(page, username, password)
        
        const club = await createClubWith(page, clubName, token)
        clubId = club.id
    })

    for (const { name, url } of pages) {
        for (const theme of themes) {
            test(`${name} - ${theme}`, async ({ page }) => {
                await testAccessibility(page, theme, url)
            })
        }
    }
})
