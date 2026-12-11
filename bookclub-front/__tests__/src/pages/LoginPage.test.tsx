import { render, screen, within } from '@/utils/test-utils'
import '@testing-library/jest-dom/vitest'
import user from '@testing-library/user-event'
import LoginPage from '@/pages/LoginPage'
import LoginService from '@/services/login'
import { test, expect, describe, vi, beforeEach } from 'vitest'

vi.mock('@/services/login')

describe('LoginPage', () => {
	beforeEach(() => {
		vi.clearAllMocks()
	})

	describe('page structure and content', () => {
		test('renders page title, heading, and description', () => {
			render(<LoginPage />)

			expect(screen.getByText('Join the Club')).toBeDefined()
			expect(
				screen.getByText('Create your own book club and start reading with your friends.')
			).toBeDefined()
		})

		test('renders login badge and login link', () => {
			render(<LoginPage />)

			const heading = screen.getByRole('heading', { name: 'Join the Club' })
			const header = heading.closest('header')

			expect(within(header as HTMLElement).getByText('Login')).toBeDefined()

			const link = screen.getByRole('link', { name: 'Go to registration' })
			expect(link).toBeDefined()
		})

		test('renders login form with all input fields and login button', () => {
			render(<LoginPage />)

			expect(screen.getByLabelText('Username')).toBeDefined()
			expect(screen.getByLabelText('Password')).toBeDefined()
			expect(screen.getByRole('button', { name: 'Log in' })).toBeDefined()
		})

		test('registration link navigates to registration page', () => {
			render(<LoginPage />)

			const link = screen.getByRole('link', { name: 'Go to registration' })
			expect(link.getAttribute('href')).toBe('/registration')
		})
	})

	describe('form submission', () => {
		test('calls login service with correct credentials and clears inputs on success', async () => {
			const loginSpy = vi.spyOn(LoginService, 'login').mockResolvedValue({ token: 'fake-token' })

			user.setup()
			render(<LoginPage />)

			const usernameInput = screen.getByLabelText('Username')
			const passwordInput = screen.getByLabelText('Password')
			const submitButton = screen.getByRole('button', { name: 'Log in' })

			await user.type(usernameInput, 'Antero')
			await user.type(passwordInput, 'Password123')

			await user.click(submitButton)

			expect(loginSpy).toHaveBeenCalledTimes(1)
			expect(loginSpy).toHaveBeenCalledWith({
				username: 'Antero',
				password: 'Password123'
			})

			expect(usernameInput).toHaveValue('')
			expect(passwordInput).toHaveValue('')
		})

		test('shows error message on wrong input', async () => {
		  	const loginSpy = vi.spyOn(LoginService, 'login')
			loginSpy.mockRejectedValue(new Error('Request failed'))

			const userSession = user.setup()
			render(<LoginPage />)

			const usernameInput = screen.getByLabelText('Username')
			const passwordInput = screen.getByLabelText('Password')
			const submitButton = screen.getByRole('button', { name: 'Log in' })

			await userSession.type(usernameInput, 'Antero')
			await userSession.type(passwordInput, 'Password')
			await userSession.click(submitButton)

			const errorMessage = await screen.findByText('Invalid username or password.')
			expect(errorMessage).toBeInTheDocument()
		})
	})
})
