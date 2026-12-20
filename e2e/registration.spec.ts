import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'

const fillRegistrationForm = async (
    page: import('@playwright/test').Page,
    username: string,
    password: string,
    confirmation = password
) => {
    await page.getByLabel('Email address').fill(`${username}@example.com`)
    await page.getByLabel('Username').fill(username)
    await page.getByLabel('Password', { exact: true }).fill(password)
    await page.getByLabel('Confirm password').fill(confirmation)
}

test('newly registered user is automatically signed in', async ({ page }) => {
    const username = `registration_${randomUUID()}`
    const password = 'E2ePassword123'

    await page.goto('/registration')
    await fillRegistrationForm(page, username, password)

    const authenticatedUserResponse = page.waitForResponse((response) =>
        response.url().endsWith('/api/login/me') && response.status() === 200
    )
    await page.getByRole('button', { name: 'Create a new account' }).click()

    await page.waitForURL('**/home')
    await expect(page).toHaveTitle('Home · Bookclub')
    await authenticatedUserResponse
    await expect.poll(() => page.evaluate(() => localStorage.getItem('loggedBookappToken')))
        .toBeTruthy()
})

test('rejects registration when passwords do not match', async ({ page }) => {
    const username = `registration_mismatch_${randomUUID()}`
    let registrationRequests = 0

    page.on('request', (request) => {
        if (request.url().endsWith('/api/users') && request.method() === 'POST') {
            registrationRequests += 1
        }
    })

    await page.goto('/registration')
    await fillRegistrationForm(page, username, 'E2ePassword123', 'DifferentPassword123')
    await page.getByRole('button', { name: 'Create a new account' }).click()

    await expect(page.getByText('Passwords do not match.')).toBeVisible()
    await expect(page.getByLabel('Confirm password')).toHaveAttribute('aria-invalid', 'true')
    await expect(page).toHaveURL(/\/registration$/)
    expect(registrationRequests).toBe(0)
})

test('requires a password of at least 10 characters', async ({ page }) => {
    const username = `registration_short_${randomUUID()}`
    let registrationRequests = 0

    page.on('request', (request) => {
        if (request.url().endsWith('/api/users') && request.method() === 'POST') {
            registrationRequests += 1
        }
    })

    await page.goto('/registration')
    await fillRegistrationForm(page, username, 'Short123', 'Short123')
    const passwordInput = page.getByLabel('Password', { exact: true })
    await expect(passwordInput).toHaveAttribute('minlength', '10')
    expect(await passwordInput.evaluate((input) => (input as HTMLInputElement).validity.tooShort))
        .toBe(true)
    await page.getByRole('button', { name: 'Create a new account' }).click()

    await expect(page).toHaveURL(/\/registration$/)
    expect(registrationRequests).toBe(0)
})

test('shows an error when the account already exists', async ({ page }) => {
    const username = `registration_duplicate_${randomUUID()}`
    const password = 'E2ePassword123'
    const registration = await page.request.post('/api/users', {
        data: {
            email: `${username}@example.com`,
            name: username,
            password
        }
    })
    expect(registration).toBeOK()

    await page.goto('/registration')
    await fillRegistrationForm(page, username, password)
    await page.getByRole('button', { name: 'Create a new account' }).click()

    await expect(page.getByText('A user with this email or name already exists.')).toBeVisible()
    await expect(page).toHaveURL(/\/registration$/)
})

test('explains that the account exists if automatic sign-in fails', async ({ page }) => {
    const username = `registration_login_failure_${randomUUID()}`
    const password = 'E2ePassword123'
    await page.route('**/api/login', async (route) => {
        await route.fulfill({
            status: 401,
            contentType: 'application/json',
            body: JSON.stringify({ error: 'Invalid username or password.' })
        })
    })

    await page.goto('/registration')
    await fillRegistrationForm(page, username, password)
    await page.getByRole('button', { name: 'Create a new account' }).click()

    await expect(page.getByText(
        'Your account was created, but automatic sign-in failed. Please sign in from the login page.'
    )).toBeVisible()
    await expect(page).toHaveURL(/\/registration$/)
    await expect.poll(() => page.evaluate(() => localStorage.getItem('loggedBookappToken')))
        .toBeNull()

    const login = await page.request.post('/api/login', {
        data: { username, password }
    })
    await expect(login).toBeOK()
})
