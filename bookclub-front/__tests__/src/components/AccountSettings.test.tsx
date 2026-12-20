import { fireEvent, render, screen, waitFor } from '@/utils/test-utils'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { AxiosError } from 'axios'
import userService from '@/services/users'

import AccountSettings from '@/components/AccountSettings'

vi.mock('@/services/users', () => ({
	default: {
		requestDeletion: vi.fn(),
		changePassword: vi.fn()
	}
}))

vi.mock('@/components/ButtonDialog.tsx', () => ({
	ButtonDialog: ({ buttonText, buttonOnClick, buttonVariant, alertDialogContinueVariant, disabled }: any) => (
		<button
			onClick={buttonOnClick}
			data-variant={buttonVariant}
			data-continue-variant={alertDialogContinueVariant}
			disabled={disabled}
		>
			{buttonText}
		</button>
	)
}))

const mockRequestDeletion = vi.mocked(userService.requestDeletion)
const mockChangePassword = vi.mocked(userService.changePassword)

const createPasswordChangeError = (errorCode: string) => {
	const error = new AxiosError('Password change failed')
	Object.defineProperty(error, 'response', { value: { data: { error: errorCode } } })
	return error
}

describe('AccountSettings', () => {
	describe('logging out', () => {
		it('calls handleLogOut when log out button is clicked', async () => {
			const user = userEvent.setup()
			const handleLogOut = vi.fn()

			render(<AccountSettings handleLogOut={handleLogOut} />)

			await user.click(screen.getByRole('button', { name: /log out/i }))

			expect(handleLogOut).toHaveBeenCalledTimes(1)
		})
	})

	describe('account actions', () => {
		it('groups account actions vertically under descriptive labels', () => {
			render(<AccountSettings handleLogOut={vi.fn()} />)

			expect(screen.getByText('Session')).toBeInTheDocument()
			expect(screen.getByText('Password')).toBeInTheDocument()
			expect(screen.getByText('Account deletion')).toBeInTheDocument()
			expect(screen.getByText('Update your account password.')).toBeInTheDocument()
		})

		it('shows a secondary change password button without wiring behavior', async () => {
			const handleLogOut = vi.fn()

			render(<AccountSettings handleLogOut={handleLogOut} />)

			const changePasswordButton = screen.getByRole('button', { name: 'Change password' })
			expect(changePasswordButton).toBeInTheDocument()
			expect(changePasswordButton).toHaveAttribute('type', 'button')
			expect(changePasswordButton).toHaveAttribute('data-variant', 'secondary')
			expect(changePasswordButton).not.toBeDisabled()
		})

		it('shows password requirements and updates confirmation matching as inputs change', async () => {
			const user = userEvent.setup()
			render(<AccountSettings handleLogOut={vi.fn()} />)
			await user.click(screen.getByRole('button', { name: 'Change password' }))

			expect(screen.getByText('New password must be at least 10 characters and no more than 72 bytes.')).toBeInTheDocument()
			expect(screen.getByLabelText('New password')).toHaveAttribute('maxLength', '72')
			expect(screen.getByLabelText('Confirm new password')).toHaveAttribute('maxLength', '72')
			expect(screen.getByText((_, element) => element?.textContent === 'Re-enter your new password to confirm it.'))
				.toBeInTheDocument()
			expect(screen.getByRole('button', { name: 'Change password' })).toBeEnabled()

			fireEvent.change(screen.getByLabelText('Current password'), { target: { value: 'CurrentPassword123' } })
			fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'NewPassword123' } })
			expect(screen.getByText('New password must be at least 10 characters and no more than 72 bytes.')
				.closest('p')?.querySelector('svg')).toHaveClass('text-foreground')
			fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: 'NewPassword12' } })
			expect(screen.getByText((_, element) => element?.textContent === 'Passwords do not match.'))
				.toBeInTheDocument()
			expect(screen.getByRole('button', { name: 'Change password' })).toBeEnabled()
			expect(screen.getByText((_, element) => element?.textContent === 'Passwords do not match.')
				.closest('p')?.querySelector('svg')).toHaveClass('text-dangerous')
			expect(screen.getByText((_, element) => element?.textContent === 'Passwords do not match.')
				.closest('p')).toHaveClass('text-muted-foreground')
			await user.click(screen.getByRole('button', { name: 'Change password' }))
			expect(mockChangePassword).not.toHaveBeenCalled()

			fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: 'NewPassword123' } })
			expect(screen.getByText((_, element) => element?.textContent === 'Passwords match.'))
				.toBeInTheDocument()
			expect(screen.getByText((_, element) => element?.textContent === 'Passwords match.')
				.closest('p')?.querySelector('svg')).toHaveClass('text-foreground')
			expect(screen.getByText((_, element) => element?.textContent === 'Passwords match.')
				.closest('p')).toHaveClass('text-muted-foreground')
		})

		it('sends matching current and new passwords to the backend for validation', async () => {
			const user = userEvent.setup()
			mockChangePassword.mockResolvedValue()
			render(<AccountSettings handleLogOut={vi.fn()} />)
			await user.click(screen.getByRole('button', { name: 'Change password' }))
			fireEvent.change(screen.getByLabelText('Current password'), { target: { value: 'CurrentPassword123' } })
			fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'CurrentPassword123' } })
			fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: 'CurrentPassword123' } })
			await user.click(screen.getByRole('button', { name: 'Change password' }))

			await waitFor(() => {
				expect(mockChangePassword).toHaveBeenCalledWith({
					currentPassword: 'CurrentPassword123',
					newPassword: 'CurrentPassword123'
				})
				expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
			})
		})

		it('submits a matching password change and closes the dialog', async () => {
			const user = userEvent.setup()
			mockChangePassword.mockResolvedValue()
			render(<AccountSettings handleLogOut={vi.fn()} />)
			await user.click(screen.getByRole('button', { name: 'Change password' }))

			fireEvent.change(screen.getByLabelText('Current password'), { target: { value: 'CurrentPassword123' } })
			fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'NewPassword123' } })
			fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: 'NewPassword123' } })
			await user.click(screen.getByRole('button', { name: 'Change password' }))

			await waitFor(() => {
				expect(mockChangePassword).toHaveBeenCalledWith({
					currentPassword: 'CurrentPassword123',
					newPassword: 'NewPassword123'
				})
				expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
			})
			expect(await screen.findByText('Password changed successfully.')).toBeInTheDocument()
		})

		it.each([
			['invalid_current_password', 'Current password is incorrect.'],
			['password_too_short', 'New password must be at least 10 characters and no more than 72 bytes.'],
			['same_password', 'New password must be different from your current password.'],
			['unknown_error', 'Could not change password. Please try again.']
		])('displays the server error for %s', async (errorCode, message) => {
			const user = userEvent.setup()
			mockChangePassword.mockRejectedValue(createPasswordChangeError(errorCode))
			render(<AccountSettings handleLogOut={vi.fn()} />)
			await user.click(screen.getByRole('button', { name: 'Change password' }))
			fireEvent.change(screen.getByLabelText('Current password'), { target: { value: 'CurrentPassword123' } })
			fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'NewPassword123' } })
			fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: 'NewPassword123' } })
			await user.click(screen.getByRole('button', { name: 'Change password' }))

			expect(await screen.findByRole('alert')).toHaveTextContent(message)
		})

		it('shows a generic error for non-Axios failures', async () => {
			const user = userEvent.setup()
			mockChangePassword.mockRejectedValue(new Error('Network failure'))
			render(<AccountSettings handleLogOut={vi.fn()} />)
			await user.click(screen.getByRole('button', { name: 'Change password' }))
			fireEvent.change(screen.getByLabelText('Current password'), { target: { value: 'CurrentPassword123' } })
			fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'NewPassword123' } })
			fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: 'NewPassword123' } })
			await user.click(screen.getByRole('button', { name: 'Change password' }))

			expect(await screen.findByRole('alert')).toHaveTextContent('Could not change password. Please try again.')
		})

		it('styles delete account as destructive', () => {
			render(<AccountSettings handleLogOut={vi.fn()} />)

			expect(screen.getByRole('button', { name: 'Delete Account' }))
				.toHaveAttribute('data-variant', 'destructive')
			expect(screen.getByRole('button', { name: 'Delete Account' }))
				.toHaveAttribute('data-continue-variant', 'destructive')
		})
	})

	describe('deleting account', () => {
		it('requests deletion and logs out on success', async () => {
			const user = userEvent.setup()
			const handleLogOut = vi.fn()
			mockRequestDeletion.mockResolvedValue(undefined)

			render(<AccountSettings handleLogOut={handleLogOut} />)

			await user.click(screen.getByRole('button', { name: 'Delete Account' }))

			expect(mockRequestDeletion).toHaveBeenCalledTimes(1)
			expect(handleLogOut).toHaveBeenCalledTimes(1)
		})

		it('deletion only requested once', async () => {
			mockRequestDeletion.mockClear()
			const user = userEvent.setup()
			const handleLogOut = vi.fn()

			// create a controlled promise
			let resolveDeletion: () => void
			const deletionPromise = new Promise<void>((resolve) => {
				resolveDeletion = resolve
			})
			mockRequestDeletion.mockReturnValue(deletionPromise)

			render(<AccountSettings handleLogOut={handleLogOut} />)

			const deleteButton = screen.getByRole('button', { name: 'Delete Account' })

			await user.click(deleteButton)
			await user.click(deleteButton)

			expect(mockRequestDeletion).toHaveBeenCalledTimes(1)

			// resolve promise
			resolveDeletion!()
		})

		it('re-enables the delete button after an error', async () => {
			const user = userEvent.setup()
			const handleLogOut = vi.fn()

			mockRequestDeletion.mockReset()
			mockRequestDeletion.mockRejectedValueOnce(new Error('Failed to delete account'))

			render(<AccountSettings handleLogOut={handleLogOut} />)

			await user.click(screen.getByRole('button', { name: 'Delete Account' }))

			await waitFor(() => {
				expect(screen.getByRole('button', { name: 'Delete Account' })).toBeEnabled()
			})

			expect(handleLogOut).not.toHaveBeenCalled()
			expect(mockRequestDeletion).toHaveBeenCalledTimes(1)
		})
	})
})
