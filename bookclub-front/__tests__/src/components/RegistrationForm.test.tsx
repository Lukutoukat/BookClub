import { fireEvent, render, screen, waitFor } from '@/utils/test-utils'
import user from '@testing-library/user-event'
import RegistrationForm from '@/components/RegistrationForm'
import userService from '@/services/users'
import { test, expect, describe, vi, beforeEach } from 'vitest'
import { AxiosError } from 'axios'

vi.mock('../../../src/services/users')

const { mockLogin } = vi.hoisted(() => ({
	mockLogin: vi.fn()
}))

vi.mock('@/hooks/useLogin', () => ({
	useLogin: () => ({ login: mockLogin })
}))

describe('RegistrationForm', () => {
	beforeEach(() => {
		vi.clearAllMocks()
		mockLogin.mockResolvedValue(true)
	})

	describe('rendering', () => {
		test('renders all form fields', () => {
			render(<RegistrationForm />)
			expect(screen.getByLabelText('Email address')).toBeDefined()
			expect(screen.getByLabelText('Username')).toBeDefined()
			expect(screen.getByLabelText('Password')).toBeDefined()
			expect(screen.getByLabelText('Confirm password')).toBeDefined()
		})

		test('renders labels, placeholders and button', () => {
			render(<RegistrationForm />)
			expect(screen.getByText('Email address')).toBeDefined()
			expect(screen.getByText('Username')).toBeDefined()
			expect(screen.getByText('Password')).toBeDefined()
			expect(screen.getByText('Confirm password')).toBeDefined()
			expect(screen.getByPlaceholderText('you@example.com')).toBeDefined()
			expect(screen.getByPlaceholderText('Username')).toBeDefined()
			expect(screen.getByPlaceholderText('Secure password')).toBeDefined()
			expect(screen.getByPlaceholderText('Confirm your password')).toBeDefined()
			expect(screen.getByText('Create a new account')).toBeDefined()
		})

		test('renders helper text', () => {
			render(<RegistrationForm />)
			expect(
				screen.getByText('Double-check the details before creating the account.')
			).toBeDefined()
			expect(			screen.getByText('Username must be at least 1 character long.')).toBeInTheDocument()
		})

		test('keeps password fields anchored while showing live validation feedback', async () => {
			const userInstance = user.setup()
			render(<RegistrationForm />)

			const passwordInput = screen.getByLabelText('Password')
			const confirmPasswordInput = screen.getByLabelText('Confirm password')
			expect(passwordInput).not.toHaveClass('mt-auto')
			expect(confirmPasswordInput).not.toHaveClass('mt-auto')
			expect(screen.getByText('Password must be at least 10 characters and no more than 72 bytes.')
				.closest('p')).toHaveClass('min-h-10', 'text-xs')
			expect(screen.getByText('Re-enter your new password to confirm it.')
				.closest('p')).toHaveClass('min-h-10', 'text-xs')
			expect(screen.getByText('Password must be at least 10 characters and no more than 72 bytes.')
				.closest('p')?.querySelector('svg')).toHaveClass('size-5', 'shrink-0')
			expect(screen.getByText('Re-enter your new password to confirm it.')
				.closest('p')?.querySelector('svg')).toHaveClass('size-5', 'shrink-0')

			await userInstance.type(passwordInput, 'TestPass123')
			await userInstance.type(confirmPasswordInput, 'DifferentPass123')

			expect(screen.getByText('Password must be at least 10 characters and no more than 72 bytes.')
				.closest('p')?.querySelector('svg')).toHaveClass('text-foreground')
			expect(screen.getByText('Passwords do not match.')
				.closest('p')?.querySelector('svg')).toHaveClass('text-dangerous')

			await userInstance.clear(confirmPasswordInput)
			await userInstance.type(confirmPasswordInput, 'TestPass123')
			expect(screen.getByText('Passwords match.')
				.closest('p')?.querySelector('svg')).toHaveClass('text-foreground')
		})

		test('renders form with empty initial values', () => {
			render(<RegistrationForm />)
			const emailInput = screen.getByLabelText('Email address') as HTMLInputElement
			const nameInput = screen.getByLabelText('Username') as HTMLInputElement
			const passwordInput = screen.getByLabelText('Password') as HTMLInputElement
			const confirmPasswordInput = screen.getByLabelText('Confirm password') as HTMLInputElement

			expect(emailInput.value).toBe('')
			expect(nameInput.value).toBe('')
			expect(passwordInput.value).toBe('')
			expect(confirmPasswordInput.value).toBe('')
		})
	})

	describe('input attributes', () => {
		test('inputs have correct types', () => {
			render(<RegistrationForm />)
			expect((screen.getByLabelText('Email address') as HTMLInputElement).type).toBe('email')
			expect((screen.getByLabelText('Password') as HTMLInputElement).type).toBe('password')
			expect((screen.getByLabelText('Confirm password') as HTMLInputElement).type).toBe('password')
		})

		test('inputs have autocomplete attributes', () => {
			render(<RegistrationForm />)
			const emailInput = screen.getByLabelText('Email address') as HTMLInputElement
			const nameInput = screen.getByLabelText('Username') as HTMLInputElement
			const passwordInput = screen.getByLabelText('Password') as HTMLInputElement
			const confirmPasswordInput = screen.getByLabelText('Confirm password') as HTMLInputElement

			expect(emailInput.autocomplete).toBe('email')
			expect(nameInput.autocomplete).toBe('name')
			expect(nameInput).toHaveAttribute('minLength', '1')
			expect(nameInput).toHaveAttribute('aria-describedby', 'username-hint')
			expect(passwordInput.autocomplete).toBe('new-password')
			expect(confirmPasswordInput.autocomplete).toBe('new-password')
		})

		test('password field has title attribute with validation guidance', () => {
			render(<RegistrationForm/>)
			const passwordInput = screen.getByLabelText('Password') as HTMLInputElement

			expect(passwordInput.title).toContain('at least 10 characters and no more than 72 bytes')
			expect(passwordInput).toHaveAttribute('maxLength', '72')
			expect(screen.getByLabelText('Confirm password')).toHaveAttribute('maxLength', '72')
		})
	})

	describe('form submission', () => {
		test('registers the user and automatically logs them in', async () => {
			vi.mocked(userService.create).mockResolvedValue({} as any)

			const userInstance = user.setup()
			render(<RegistrationForm />)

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

		test('explains that the account was created if automatic login fails', async () => {
			vi.mocked(userService.create).mockResolvedValue({} as any)
			mockLogin.mockResolvedValue(false)

			const userInstance = user.setup()
			render(<RegistrationForm />)

			await userInstance.type(screen.getByLabelText('Email address'), 'test@example.com')
			await userInstance.type(screen.getByLabelText('Username'), 'testuser')
			await userInstance.type(screen.getByLabelText('Password'), 'TestPass123')
			await userInstance.type(screen.getByLabelText('Confirm password'), 'TestPass123')
			await userInstance.click(screen.getByRole('button', { name: 'Create a new account' }))

			await waitFor(() => {
				expect(screen.getByText(
					'Your account was created, but automatic sign-in failed. Please sign in from the login page.'
				)).toBeDefined()
			})
			expect(userService.create).toHaveBeenCalledTimes(1)
			expect(mockLogin).toHaveBeenCalledWith('testuser', 'TestPass123')
		})

		test('does not submit when passwords do not match', async () => {
			vi.mocked(userService.create).mockResolvedValue({} as any)

			const userInstance = user.setup()
			render(<RegistrationForm />)

			await userInstance.type(screen.getByLabelText('Email address'), 'test@example.com')
			await userInstance.type(screen.getByLabelText('Username'), 'testuser')
			await userInstance.type(screen.getByLabelText('Password'), 'TestPass123')
			await userInstance.type(screen.getByLabelText('Confirm password'), 'DifferentPass123')

			await userInstance.click(screen.getByRole('button', { name: 'Create a new account' }))

			expect(userService.create).not.toHaveBeenCalled()
		})

		test('does not submit a password shorter than the backend minimum', async () => {
			const userInstance = user.setup()
			render(<RegistrationForm />)

			await userInstance.type(screen.getByLabelText('Email address'), 'test@example.com')
			await userInstance.type(screen.getByLabelText('Username'), 'testuser')
			await userInstance.type(screen.getByLabelText('Password'), 'weak')
			await userInstance.type(screen.getByLabelText('Confirm password'), 'weak')

			await userInstance.click(screen.getByRole('button', { name: 'Create a new account' }))

			// The alert is shown by the browser, but we can check that the service wasn't called
			expect(vi.mocked(userService.create)).not.toHaveBeenCalled()
		})

		test('does not submit a password exceeding the backend byte limit', () => {
			render(<RegistrationForm />)

			fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'test@example.com' } })
			fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'testuser' } })
			fireEvent.change(screen.getByLabelText('Password'), { target: { value: '€'.repeat(25) } })
			fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: '€'.repeat(25) } })
			fireEvent.submit(screen.getByLabelText('Confirm password').closest('form')!)

			expect(screen.getByText('Password must be at least 10 characters and no more than 72 bytes.')
				.closest('p')?.querySelector('svg')).toHaveClass('text-dangerous')
			expect(screen.queryByRole('alert')).not.toBeInTheDocument()
			expect(userService.create).not.toHaveBeenCalled()
		})

		test('shows error message from failed API call', async () => {
			const error = new AxiosError('existing_user', '400', undefined, undefined, {
				data: {error: 'existing_user'},
				status: 400,
				statusText: 'Bad Request',
				headers: {},
				config: {} as any
			} as any)
			vi.mocked(userService.create).mockRejectedValue(error)

			const userInstance = user.setup()
			render(<RegistrationForm/>)

			await userInstance.type(screen.getByLabelText('Email address'), 'test@example.com')
			await userInstance.type(screen.getByLabelText('Username'), 'testuser')
			await userInstance.type(screen.getByLabelText('Password'), 'TestPass123')
			await userInstance.type(screen.getByLabelText('Confirm password'), 'TestPass123')

			await userInstance.click(screen.getByRole('button', {name: 'Create a new account'}))

			await waitFor(() => {
				expect(
					screen.getByText('A user with this email or name already exists.')
				).toBeDefined()
			})
		})

		test('unexpected API error shows generic failed error message', async () => {
			const error = new AxiosError('unknown_error', '400', undefined, undefined, {
				data: {error: 'unknown_error'},
				status: 400,
				statusText: 'Bad Request',
				headers: {},
				config: {} as any
			} as any)
			vi.mocked(userService.create).mockRejectedValue(error)

			const userInstance = user.setup()
			render(<RegistrationForm/>)

			await userInstance.type(screen.getByLabelText('Email address'), 'test@example.com')
			await userInstance.type(screen.getByLabelText('Username'), 'testuser')
			await userInstance.type(screen.getByLabelText('Password'), 'TestPass123')
			await userInstance.type(screen.getByLabelText('Confirm password'), 'TestPass123')

			await userInstance.click(screen.getByRole('button', {name: 'Create a new account'}))

			await waitFor(() => {
				expect(
					screen.getByText('Registration failed.')
				).toBeDefined()
			})
		})

		test('clears form after successful registration', async () => {
			vi.mocked(userService.create).mockResolvedValue({} as any)

			const userInstance = user.setup()
			render(<RegistrationForm />)

			const emailInput = screen.getByLabelText('Email address') as HTMLInputElement
			const nameInput = screen.getByLabelText('Username') as HTMLInputElement
			const passwordInput = screen.getByLabelText('Password') as HTMLInputElement
			const confirmPasswordInput = screen.getByLabelText('Confirm password') as HTMLInputElement

			await userInstance.type(emailInput, 'test@example.com')
			await userInstance.type(nameInput, 'testuser')
			await userInstance.type(passwordInput, 'TestPass123')
			await userInstance.type(confirmPasswordInput, 'TestPass123')

			await userInstance.click(screen.getByRole('button', { name: 'Create a new account' }))

			await waitFor(() => {
				expect(emailInput.value).toBe('')
				expect(nameInput.value).toBe('')
				expect(passwordInput.value).toBe('')
				expect(confirmPasswordInput.value).toBe('')
			})
		})
	})
})
