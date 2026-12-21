import { expect, test, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'

import { createClubWith, loginWith, registerWith } from './helper'

const createSavedBook = async (page: Page, title: string, author: string) => {
	await page.getByRole('button', { name: 'Create a new book' }).click()
	const dialog = page.getByRole('dialog')
	await dialog.getByRole('radio', { name: 'Manual', exact: true }).click()
	await dialog.getByLabel('Title').fill(title)
	await dialog.getByLabel('Author').fill(author)
	await dialog.getByLabel('Year').fill('2020')
	await dialog.getByRole('button', { name: 'Add', exact: true }).click()
	await expect(dialog).toBeHidden()
	await expect(page.getByText(title, { exact: true })).toBeVisible()
}

test('books can be searched and proposed using the selector and creation dialog', async ({ page }) => {
	const suffix = randomUUID()
	const username = `book_suggestions_${suffix}`
	const password = 'E2ePassword123'

	await registerWith(page, username, password)
	const token = await loginWith(page, username, password)
	const club = await createClubWith(page, `BookSuggestions_${suffix}`, token)

	await page.goto('/books')
	await createSavedBook(page, `Searchable Book ${suffix}`, 'E2E Author One')
	await createSavedBook(page, `Another Book ${suffix}`, 'E2E Author Two')

	await page.goto(`/club/${club.id}`)
	await page.getByRole('tab', { name: 'Cycles' }).click({ force: true })
	await page.getByRole('button', { name: 'Create new cycle' }).click({ force: true })
	await page.getByRole('dialog').getByRole('button', { name: 'Create', exact: true }).click({ force: true })
	await page.goto(`/club/${club.id}?tab=home`)

	await expect(page.getByRole('button', { name: 'Create a new book' })).toBeVisible()

	const savedBookSearch = page.getByPlaceholder('Search saved')
	await savedBookSearch.fill(`Searchable Book ${suffix}`)
	const matchingBook = page.getByRole('option').filter({ hasText: `Searchable Book ${suffix}` })
	await expect(matchingBook).toBeVisible()
	await savedBookSearch.press('Enter')

	const confirmation = page.getByRole('alertdialog')
	await expect(confirmation).toBeVisible()
	await confirmation.getByRole('button', { name: 'Continue' }).click({ force: true })
	await expect(confirmation).toHaveAttribute('data-state', 'closed')
	await expect(page.getByText(`Searchable Book ${suffix}`, { exact: true })).toBeVisible()

	await page.getByPlaceholder('Search saved').fill(`Another Book ${suffix}`)
	const secondBook = page.getByRole('option').filter({ hasText: `Another Book ${suffix}` })
	await expect(secondBook).toBeVisible()
	await page.getByPlaceholder('Search saved').press('Enter')
	const secondConfirmation = page.getByRole('alertdialog')
	await secondConfirmation.getByRole('button', { name: 'Continue' }).click({ force: true })
	await expect(secondConfirmation).toHaveAttribute('data-state', 'closed')
	await expect(page.getByText(`Another Book ${suffix}`, { exact: true })).toBeVisible()

	await page.getByRole('button', { name: /Switch/ }).click({ force: true })
	const suggestedBookSearch = page.getByPlaceholder('Search suggested')
	await suggestedBookSearch.click({ force: true })
	const dropdownBooks = page.getByRole('option')
	await expect(dropdownBooks).toHaveCount(2)

	const spacingAndColors = await dropdownBooks.evaluateAll((items) => {
		const itemRects = items.map((item) => item.getBoundingClientRect())
		const itemColors = items.map((item) => getComputedStyle(item).backgroundColor)
		const listColor = getComputedStyle(items[0].parentElement!.parentElement!).backgroundColor

		return {
			gap: itemRects[1].top - itemRects[0].bottom,
			itemColor: itemColors[0],
			listColor
		}
	})
	expect(spacingAndColors.gap).toBeGreaterThan(0)
	expect(spacingAndColors.itemColor).not.toBe(spacingAndColors.listColor)
})
