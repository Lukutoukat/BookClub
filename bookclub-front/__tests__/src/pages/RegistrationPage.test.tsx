import { render, screen, waitFor, within } from '@/utils/test-utils'
import user from '@testing-library/user-event'
import { BrowserRouter } from 'react-router-dom'
import { AxiosError } from "axios";
import RegistrationPage from '@/pages/RegistrationPage'
import userService from '@/services/users'
import { test, expect, describe, vi, beforeEach } from 'vitest'

vi.mock('../../../src/services/users')

const { mockLogin } = vi.hoisted(() => ({
	mockLogin: vi.fn()
}))

vi.mock('@/hooks/useLogin', () => ({
	useLogin: () => ({ login: mockLogin })
}))

describe('RegistrationPage', () => {
	beforeEach(() => {
		vi.clearAllMocks()
		mockLogin.mockResolvedValue(true)
	})

	describe('page structure and content', () => {
		test('renders page title, heading, and description', () => {
			render(<RegistrationPage />)

			expect(screen.getByText('Join the Club')).toBeDefined()
			expect(screen.getByText('Create an Account')).toBeDefined()
		})

		test('renders registration badge and login link', () => {
			render(<RegistrationPage />)

			const heading = screen.getByRole('heading', { name: 'Join the Club' })
			const header = heading.closest('header')

			expect(within(header as HTMLElement).getByText('Registration')).toBeDefined()

			const link = screen.getByRole('link', { name: 'Go to login' })
			expect(link).toBeDefined()
		})

		test('renders registration form with all input fields and submit button', () => {
			render(<RegistrationPage />)

			expect(screen.getByLabelText('Email address')).toBeDefined()
			expect(screen.getByLabelText('Username')).toBeDefined()
			expect(screen.getByLabelText('Password')).toBeDefined()
			expect(screen.getByLabelText('Confirm password')).toBeDefined()
			expect(screen.getByRole('button', { name: 'Create a new account' })).toBeDefined()
		})

		test('login link navigates to login page', () => {
			render(<RegistrationPage />)

			const link = screen.getByRole('link', { name: 'Go to login' })
			expect(link.getAttribute('href')).toBe('/login')
		})
	})

	describe('form submission', () => {
		test('registers the user and automatically logs them in', async () => {
			vi.mocked(userService.create).mockResolvedValue({} as any)

			const userInstance = user.setup()
			render(<RegistrationPage />)

			await userInstance.type(screen.getByLabelText('Email address'), 'test@example.com')
			await userInstance.type(screen.getByLabelText('Username'), 'testuser')
			await userInstance.type(screen.getByLabelText('Password'), 'TestPass123')
			await userInstance.type(screen.getByLabelText('Confirm password'), 'TestPass123')

			await userInstance.click(screen.getByRole('button', { name: 'Create a new account' }))

			await waitFor(() => expect(userService.create).toHaveBeenCalledWith({
				email: 'test@example.com',
				name: 'testuser',
				password: 'TestPass123'
			}))
			expect(mockLogin).toHaveBeenCalledWith('testuser', 'TestPass123')
		})

		test('shows error message on axios exception', async () => {
			vi.mocked(userService.create).mockRejectedValue(new AxiosError('Request failed'))

			const userInstance = user.setup()
			render(<RegistrationPage />)

			await userInstance.type(screen.getByLabelText('Email address'), 'test@test')
			await userInstance.type(screen.getByLabelText('Username'), 'testuser')
			await userInstance.type(screen.getByLabelText('Password'), 'TestPass123')
			await userInstance.type(screen.getByLabelText('Confirm password'), 'TestPass123')

			await userInstance.click(screen.getByRole('button', { name: 'Create a new account' }))

			const errorMessage = await screen.findByText('Registration failed.')
			expect(errorMessage).toBeInTheDocument()
		})

		test('shows unexpected error message if something goes wrong', async () => {
			vi.mocked(userService.create).mockRejectedValue(new Error('Request failed'))

			const userInstance = user.setup()
			render(<RegistrationPage />)

			await userInstance.type(screen.getByLabelText('Email address'), 'test@test')
			await userInstance.type(screen.getByLabelText('Username'), 'testuser')
			await userInstance.type(screen.getByLabelText('Password'), 'TestPass123')
			await userInstance.type(screen.getByLabelText('Confirm password'), 'TestPass123')

			await userInstance.click(screen.getByRole('button', { name: 'Create a new account' }))

			const errorMessage = await screen.findByText('Unexpected error occurred.')
			expect(errorMessage).toBeInTheDocument()
		})
	})
})
