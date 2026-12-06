import { test, expect, Page } from '@playwright/test';
import { registerWith, loginWith, createClubWith } from './helper';
import { randomUUID } from 'node:crypto'
import AxeBuilder from '@axe-core/playwright'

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

const testAccessibility = async (page: Page, url: string) => {
    await page.goto(url)

    const accessibilityScanResults = await new AxeBuilder({ page }).analyze()

    await test.info().attach('axe-results.json', {
        body: JSON.stringify(accessibilityScanResults, null, 2),
        contentType: 'application/json',
    })

    const formattedViolations = accessibilityScanResults.violations.map((violation) => ({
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

    expect(formattedViolations, 'Accessibility violations found').toEqual([])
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

    test('home page', async ({ page }) => {
        await testAccessibility(page, '/home')
    })
})
