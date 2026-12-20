
import { test, expect, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'

const futureDateTime = (hoursFromNow: number) => {
    const date = new Date(Date.now() + hoursFromNow * 60 * 60 * 1000)
    date.setSeconds(0, 0)
    return date
}

const ordinal = (day: number) => {
    if (day % 10 === 1 && day !== 11) return 'st'
    if (day % 10 === 2 && day !== 12) return 'nd'
    if (day % 10 === 3 && day !== 13) return 'rd'
    return 'th'
}

const setDateTime = async (page: Page, fieldLabel: string, date: Date) => {
    const weekday = date.toLocaleDateString('en-US', { weekday: 'long' })
    const month = date.toLocaleDateString('en-US', { month: 'long' })
    const dayLabel = `${weekday}, ${month} ${date.getDate()}${ordinal(date.getDate())}, ${date.getFullYear()}`
    const trigger = page.getByRole('button', { name: fieldLabel, exact: true })

    await trigger.click()
    const picker = page.locator('[data-slot="popover-content"]')
    await picker.getByRole('button', { name: dayLabel, exact: true }).press('Enter')
    await picker.getByRole('button', { name: 'Save', exact: true }).press('Enter')
    await expect(trigger).toHaveAttribute('data-state', 'closed')
}

const createUserAndOpenEvents = async (page: Page, suffix: string) => {
    const username = `e2e_user_${suffix}`
    const password = 'E2ePassword123'

    const registrationResponse = await page.request.post('/api/users', {
        data: {
            email: `${username}@example.com`,
            name: username,
            password
        }
    })
    expect(registrationResponse.ok()).toBe(true)

    const loginResponse = await page.request.post('/api/login', {
        data: { username, password }
    })
    expect(loginResponse.ok()).toBe(true)
    const { token } = await loginResponse.json() as { token: string }
    await page.goto('/login')
    await page.evaluate((loginToken) => {
        localStorage.setItem('loggedBookappToken', loginToken)
    }, token)
    await page.goto('/home')

    await page.goto('/create')
    await page.getByLabel('Name your book club').fill(`E2E Club ${suffix}`)
    await page.getByRole('button', { name: 'Create', exact: true }).click()
    await page.waitForURL('**/club/*')

    await page.getByRole('tab', { name: 'Events' }).click()
    await expect(page.getByText('No events yet.')).toBeVisible()
}

test('admin can create a meeting event', async ({ page }) => {
    const suffix = `${randomUUID()}_meeting`
    await createUserAndOpenEvents(page, suffix)

    await page.getByRole('button', { name: 'Create Event', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: 'Create Event' })
    await dialog.getByLabel('Event Name').fill('E2E Reading Circle')
    await dialog.getByLabel('Event Description').fill('A meeting created by an end-to-end test.')
    await setDateTime(page, 'Meeting Date', futureDateTime(24))
    await dialog.getByRole('button', { name: 'Create Event', exact: true }).click()

    await expect(dialog).toBeHidden()
    await expect(page.getByTitle('E2E Reading Circle')).toBeVisible()
    await expect(page.getByText('A meeting created by an end-to-end test.')).toBeVisible()
    await expect(page.getByText('Meeting Date: Pending')).toHaveCount(0)
})

test('admin can edit a meeting event and the changes persist after reload', async ({ page }) => {
    const suffix = `${randomUUID()}_edit_meeting`
    await createUserAndOpenEvents(page, suffix)

    await page.getByRole('button', { name: 'Create Event', exact: true }).click()
    const createDialog = page.getByRole('dialog', { name: 'Create Event' })
    await createDialog.getByLabel('Event Name').fill('E2E Editable Meeting')
    await createDialog.getByLabel('Event Description').fill('Original meeting description.')
    await setDateTime(page, 'Meeting Date', futureDateTime(24))
    await createDialog.getByRole('button', { name: 'Create Event', exact: true }).click()

    await expect(createDialog).toBeHidden()
    await expect(page.getByTitle('E2E Editable Meeting')).toBeVisible()

    await page.getByRole('button', { name: 'Edit', exact: true }).click()
    const editDialog = page.getByRole('dialog', { name: 'Edit Event' })
    await editDialog.getByLabel('Event Name').fill('E2E Updated Meeting')
    await editDialog.getByLabel('Event Description').fill('Updated meeting description.')
    await setDateTime(page, 'Meeting Date', futureDateTime(48))
    await editDialog.getByRole('button', { name: 'Save Changes' }).click()

    await expect(editDialog).toBeHidden()
    await expect(page.getByTitle('E2E Updated Meeting')).toBeVisible()
    await expect(page.getByText('Updated meeting description.')).toBeVisible()
    await expect(page.getByTitle('E2E Editable Meeting')).toHaveCount(0)

    await page.reload()
    await page.getByRole('tab', { name: 'Events' }).click()
    await expect(page.getByTitle('E2E Updated Meeting')).toBeVisible()
    await expect(page.getByText('Updated meeting description.')).toBeVisible()
})

test('admin can create a date poll event', async ({ page }) => {
    const suffix = `${randomUUID()}_poll`
    await createUserAndOpenEvents(page, suffix)

    await page.getByRole('button', { name: 'Create Event', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: 'Create Event' })
    await dialog.getByLabel('Event Name').fill('E2E Date Poll')
    await dialog.getByLabel('Create Date Poll').check()

    await setDateTime(page, 'Poll Ends At', futureDateTime(24))
    await setDateTime(page, 'Option 1', futureDateTime(48))
    await setDateTime(page, 'Option 2', futureDateTime(72))
    await dialog.getByRole('button', {name: 'Create Event', exact: true}).click()

    await expect(dialog).toBeHidden()
    await expect(page.getByTitle('E2E Date Poll')).toBeVisible()
    await expect(page.getByText('Ends At')).toBeVisible()
})

test('admin can edit an active date poll and add an option', async ({ page }) => {
    const suffix = `${randomUUID()}_edit_poll`
    await createUserAndOpenEvents(page, suffix)

    await page.getByRole('button', { name: 'Create Event', exact: true }).click()
    const createDialog = page.getByRole('dialog', { name: 'Create Event' })
    await createDialog.getByLabel('Event Name').fill('E2E Editable Date Poll')
    await createDialog.getByLabel('Create Date Poll').check()
    await setDateTime(page, 'Poll Ends At', futureDateTime(24))
    await setDateTime(page, 'Option 1', futureDateTime(48))
    await setDateTime(page, 'Option 2', futureDateTime(72))
    await createDialog.getByRole('button', { name: 'Create Event', exact: true }).click()

    await expect(createDialog).toBeHidden()
    await expect(page.getByTitle('E2E Editable Date Poll')).toBeVisible()

    await page.getByRole('button', { name: 'Edit', exact: true }).click()
    const editDialog = page.getByRole('dialog', { name: 'Edit Event' })
    await editDialog.getByLabel('Event Name').fill('E2E Updated Date Poll')
    await editDialog.getByLabel('Add Option').press('Enter')
    await setDateTime(page, 'Option 3', futureDateTime(120))
    await editDialog.getByRole('button', { name: 'Save Changes' }).click()

    await expect(editDialog).toBeHidden()
    await expect(page.getByTitle('E2E Updated Date Poll')).toBeVisible()
    await expect(page.getByText('Ends At')).toBeVisible()

    await page.reload()
    await page.getByRole('tab', { name: 'Events' }).click()
    await expect(page.getByTitle('E2E Updated Date Poll')).toBeVisible()
    await expect(page.getByText('Ends At')).toBeVisible()
})

test('admin cannot create a poll with an option before the poll end', async ({ page }) => {
    const suffix = `${randomUUID()}_invalid_poll`
    await createUserAndOpenEvents(page, suffix)

    await page.getByRole('button', { name: 'Create Event', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: 'Create Event' })
    await dialog.getByLabel('Event Name').fill('E2E Invalid Date Poll')
    await dialog.getByLabel('Create Date Poll').check()

    const pollEndsAt = futureDateTime(48)
    await setDateTime(page, 'Poll Ends At', pollEndsAt)
    await page.getByRole('button', { name: 'Option 1', exact: true }).click()
    const picker = page.locator('[data-slot="popover-content"]')
    const beforePollEnd = futureDateTime(24)
    const weekday = beforePollEnd.toLocaleDateString('en-US', { weekday: 'long' })
    const month = beforePollEnd.toLocaleDateString('en-US', { month: 'long' })
    const disabledDay = `${weekday}, ${month} ${beforePollEnd.getDate()}${ordinal(beforePollEnd.getDate())}, ${beforePollEnd.getFullYear()}`
    await expect(picker.getByRole('button', { name: disabledDay, exact: true })).toBeDisabled()
    await picker.getByRole('button', { name: 'Save', exact: true }).click()

    await setDateTime(page, 'Option 1', futureDateTime(72))
    await setDateTime(page, 'Option 2', futureDateTime(96))
    await expect(dialog.getByText('Poll options must be after the poll end date.')).toBeHidden()
    await expect(dialog.getByRole('button', { name: 'Create Event', exact: true })).toBeEnabled()
})

test('admin can add a third date poll option', async ({ page }) => {
    const suffix = `${randomUUID()}_three_options`
    await createUserAndOpenEvents(page, suffix)

    await page.getByRole('button', { name: 'Create Event', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: 'Create Event' })
    await dialog.getByLabel('Event Name').fill('E2E Three Option Poll')
    await dialog.getByLabel('Create Date Poll').check()
    await dialog.getByLabel('Add Option').click()

    await setDateTime(page, 'Poll Ends At', futureDateTime(24))
    await setDateTime(page, 'Option 1', futureDateTime(48))
    await setDateTime(page, 'Option 2', futureDateTime(72))
    await setDateTime(page, 'Option 3', futureDateTime(96))
    await dialog.getByRole('button', {name: 'Create Event', exact: true}).click()

    await expect(dialog).toBeHidden()
    await expect(page.getByTitle('E2E Three Option Poll')).toBeVisible()
})

test('admin can delete an event', async ({page}) => {
    const suffix = `${randomUUID()}_delete`
    await createUserAndOpenEvents(page, suffix)

    await page.getByRole('button', {name: 'Create Event', exact: true}).click()
    const dialog = page.getByRole('dialog', { name: 'Create Event' })
    await dialog.getByLabel('Event Name').fill('E2E Deletable Event')
    await setDateTime(page, 'Meeting Date', futureDateTime(24))
    await dialog.getByRole('button', {name: 'Create Event', exact: true}).click()

    await expect(dialog).toBeHidden()
    await expect(page.getByTitle('E2E Deletable Event')).toBeVisible()

    await page.getByTitle('Delete').click()
    const confirm = page.getByRole('alertdialog')
    await expect(confirm).toBeVisible()
    await confirm.getByRole('button', {name: 'Delete', exact: true}).click()

    await expect(page.getByTitle('E2E Deletable Event')).toHaveCount(0)
    await expect(page.getByText('No events yet.')).toBeVisible()
})

test('admin can cancel event deletion', async ({page}) => {
    const suffix = `${randomUUID()}_cancel_delete`
    await createUserAndOpenEvents(page, suffix)

    await page.getByRole('button', {name: 'Create Event', exact: true}).click()
    const dialog = page.getByRole('dialog', { name: 'Create Event' })
    await dialog.getByLabel('Event Name').fill('E2E Cancel Deletion Event')
    await setDateTime(page, 'Meeting Date', futureDateTime(24))
    await dialog.getByRole('button', {name: 'Create Event', exact: true}).click()

    await expect(dialog).toBeHidden()
    await expect(page.getByTitle('E2E Cancel Deletion Event')).toBeVisible()

    await page.getByTitle('Delete').click()
    const confirm = page.getByRole('alertdialog')
    await expect(confirm).toBeVisible()
    await confirm.getByRole('button', {name: 'Cancel',}).click()

    await expect(confirm).toBeHidden()
    await expect(page.getByTitle('E2E Cancel Deletion Event')).toBeVisible()

    await page.reload()
    await page.getByRole('tab', {name: 'Events'}).click()
    await expect(page.getByTitle('E2E Cancel Deletion Event')).toBeVisible()
})