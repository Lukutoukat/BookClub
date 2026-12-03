import { test, expect, Page } from '@playwright/test';
import { registerWith, loginWith, createClubWith } from './helper';
import { randomUUID } from 'node:crypto'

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

const endCurrentPhase = async (page: Page) => {
    await gotoCycleHistory(page)
    await page.getByRole('button', { name: 'End Phase' }).first().click({ force: true })
    const confirmation = page.getByRole('alertdialog')
    await expect(confirmation).toBeVisible()
    await confirmation.getByRole('button', { name: 'End Phase' }).click({ force: true })
}

test.describe('cycle progress timeline', () => {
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

    test('new cycle information is displayed on club home page', async ({ page }) => {
        await page.goto(`/club/${clubId}`)

        await createCycle(page)

        const card = page.getByTestId('progress-card')
        await expect(card.getByText('Current Cycle')).toBeVisible()
        await expect(card.getByText('Current Phase')).toBeVisible()
        await expect(card.getByText('Suggest Books')).toBeVisible()
        await expect(card.getByText('Suggest which book should be read next')).toBeVisible()
        await expect(card.getByText('Time Left')).toBeVisible()
        await expect(card.getByText('13', { exact: true })).toBeVisible()
        await expect(card.getByText('Next phase: Voting', { exact: true })).toBeVisible()
        await expect(card.getByText('Suggestions')).toBeVisible()
        await expect(card.getByText('Voting', { exact: true })).toBeVisible()
        await expect(card.getByText('Results')).toBeVisible()
    })

    test('cycle information updates when moving to anothor phase', async ({ page }) => {
        await page.goto(`/club/${clubId}`)

        await createCycle(page)

        await endCurrentPhase(page)
        await page.goto(`/club/${clubId}`)

        const card = page.getByTestId('progress-card')
        await expect(card.getByText('Vote Books')).toBeVisible()
        await expect(card.getByText('27', { exact: true })).toBeVisible()
        await expect(card.getByText('Vote which books you\'d like to read')).toBeVisible()
        await expect(card.getByText('Next phase: Results', { exact: true })).toBeVisible()

        await endCurrentPhase(page)
        await page.goto(`/club/${clubId}`)

        await expect(card.getByText('Voting Results')).toBeVisible()
        await expect(card.getByText('Check the results of the vote below')).toBeVisible()
    })
})
