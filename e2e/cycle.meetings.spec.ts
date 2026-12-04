
import { test, expect, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'

const futureDateTime = (hoursFromNow: number) => {
    const date = new Date(Date.now() + hoursFromNow * 60 * 60 * 1000)
    const pad = (value: number) => value.toString().padStart(2, '0')

    return [
        date.getFullYear(),
        pad(date.getMonth() + 1),
        pad(date.getDate())
    ].join('-') + `T${pad(date.getHours())}:${pad(date.getMinutes())}`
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
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Event Name').fill('E2E Reading Circle')
    await dialog.getByLabel('Event Description').fill('A meeting created by an end-to-end test.')
    await dialog.getByLabel('Meeting Date').fill(futureDateTime(24))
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
    const createDialog = page.getByRole('dialog')
    await createDialog.getByLabel('Event Name').fill('E2E Editable Meeting')
    await createDialog.getByLabel('Event Description').fill('Original meeting description.')
    await createDialog.getByLabel('Meeting Date').fill(futureDateTime(24))
    await createDialog.getByRole('button', { name: 'Create Event', exact: true }).click()

    await expect(createDialog).toBeHidden()
    await expect(page.getByTitle('E2E Editable Meeting')).toBeVisible()

    await page.getByRole('button', { name: 'Edit', exact: true }).click()
    const editDialog = page.getByRole('dialog')
    await editDialog.getByLabel('Event Name').fill('E2E Updated Meeting')
    await editDialog.getByLabel('Event Description').fill('Updated meeting description.')
    await editDialog.getByLabel('Meeting Date').fill(futureDateTime(48))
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
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Event Name').fill('E2E Date Poll')
    await dialog.getByLabel('Create Date Poll').check()

    const dateInputs = dialog.locator('input[type="datetime-local"]')
    await dateInputs.nth(0).fill(futureDateTime(48))
    await dateInputs.nth(1).fill(futureDateTime(72))
    await dialog.getByLabel('Poll Ends At').fill(futureDateTime(24))
    await dialog.getByRole('button', {name: 'Create Event', exact: true}).click()

    await expect(dialog).toBeHidden()
    await expect(page.getByTitle('E2E Date Poll')).toBeVisible()
    await expect(page.getByText('Ends At')).toBeVisible()
})

test('admin can edit an active date poll and add an option', async ({ page }) => {
    const suffix = `${randomUUID()}_edit_poll`
    await createUserAndOpenEvents(page, suffix)

    await page.getByRole('button', { name: 'Create Event', exact: true }).click()
    const createDialog = page.getByRole('dialog')
    await createDialog.getByLabel('Event Name').fill('E2E Editable Date Poll')
    await createDialog.getByLabel('Create Date Poll').check()
    const createDateInputs = createDialog.locator('input[type="datetime-local"]')
    await createDateInputs.nth(0).fill(futureDateTime(48))
    await createDateInputs.nth(1).fill(futureDateTime(72))
    await createDialog.getByLabel('Poll Ends At').fill(futureDateTime(24))
    await createDialog.getByRole('button', { name: 'Create Event', exact: true }).click()

    await expect(createDialog).toBeHidden()
    await expect(page.getByTitle('E2E Editable Date Poll')).toBeVisible()

    await page.getByRole('button', { name: 'Edit', exact: true }).click()
    const editDialog = page.getByRole('dialog')
    await editDialog.getByLabel('Event Name').fill('E2E Updated Date Poll')
    await editDialog.getByLabel('Poll Ends At').fill(futureDateTime(36))
    await editDialog.getByLabel('Option 1').fill(futureDateTime(60))
    await editDialog.getByLabel('Option 2').fill(futureDateTime(84))
    await editDialog.getByLabel('Add Option').click()
    await editDialog.getByLabel('Option 3').fill(futureDateTime(108))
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
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Event Name').fill('E2E Invalid Date Poll')
    await dialog.getByLabel('Create Date Poll').check()

    const dateInputs = dialog.locator('input[type="datetime-local"]')
    await dateInputs.nth(0).fill(futureDateTime(12))
    await dateInputs.nth(1).fill(futureDateTime(48))
    await dialog.getByLabel('Poll Ends At').fill(futureDateTime(24))

    await expect(dialog.getByText('Poll options must be after the poll end date.')).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Create Event', exact: true })).toBeDisabled()

    await dateInputs.nth(0).fill(futureDateTime(36))
    await expect(dialog.getByText('Poll options must be after the poll end date.')).toBeHidden()
    await expect(dialog.getByRole('button', { name: 'Create Event', exact: true })).toBeEnabled()
})

test('admin can add a third date poll option', async ({ page }) => {
    const suffix = `${randomUUID()}_three_options`
    await createUserAndOpenEvents(page, suffix)

    await page.getByRole('button', { name: 'Create Event', exact: true }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Event Name').fill('E2E Three Option Poll')
    await dialog.getByLabel('Create Date Poll').check()
    await dialog.getByLabel('Add Option').click()

    const dateInputs = dialog.locator('input[type="datetime-local"]')
    await dateInputs.nth(0).fill(futureDateTime(48))
    await dateInputs.nth(1).fill(futureDateTime(72))
    await dateInputs.nth(2).fill(futureDateTime(96))
    await dialog.getByLabel('Poll Ends At').fill(futureDateTime(24))
    await dialog.getByRole('button', {name: 'Create Event', exact: true}).click()

    await expect(dialog).toBeHidden()
    await expect(page.getByTitle('E2E Three Option Poll')).toBeVisible()
})

test('admin can delete an event', async ({page}) => {
    const suffix = `${randomUUID()}_delete`
    await createUserAndOpenEvents(page, suffix)

    await page.getByRole('button', {name: 'Create Event', exact: true}).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Event Name').fill('E2E Deletable Event')
    await dialog.getByLabel('Meeting Date').fill(futureDateTime(24))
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
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Event Name').fill('E2E Cancel Deletion Event')
    await dialog.getByLabel('Meeting Date').fill(futureDateTime(24))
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