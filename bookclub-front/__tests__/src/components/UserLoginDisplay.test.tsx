import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { UserLoginDisplay } from '@/components/UserLoginDisplay'
import { AppProvider } from '@/context/AppContext.tsx'
import { vi } from 'vitest'

const { mockLogout } = vi.hoisted(() => ({
	mockLogout: vi.fn()
}))

vi.mock('@/hooks/useLogin', () => ({
	useLogin: () => ({ logout: mockLogout })
}))

describe('UserLoginDisplay', () => {
	it('shows a logout icon button beside the logged-in user and calls logout', async () => {
		const user = userEvent.setup()

		render(
			<AppProvider user={{ id: '1', name: 'Matti', email: 'matti@gmail.com' }}>
				<UserLoginDisplay />
			</AppProvider>
		)

		const logoutButton = screen.getByRole('button', { name: 'Log out' })
		expect(logoutButton).toBeInTheDocument()
		expect(logoutButton).toHaveAttribute('data-variant', 'outline')
		expect(logoutButton.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')

		await user.click(logoutButton)
		const confirmation = screen.getByRole('alertdialog')
		expect(confirmation).toHaveTextContent('Are you sure you want to log out?')
		expect(mockLogout).not.toHaveBeenCalled()

		await user.click(screen.getByRole('button', { name: 'Log out' }))
		expect(mockLogout).toHaveBeenCalledOnce()
	})

	it('returns null when no user is logged in', () => {
		const { container } = render(
			<AppProvider user={undefined}>
				<UserLoginDisplay />
			</AppProvider>
		)
		expect(container.firstChild).toBeNull()
	})

	it('displays logged in user name when user exists', () => {
		const user = { id: '1', name: 'Matti', email: 'matti@gmail.com' }

		render(
			<AppProvider user={user}>
				<UserLoginDisplay />
			</AppProvider>
		)

		expect(screen.getByText(/Logged in as: Matti/i)).toBeInTheDocument()
	})

	it('returns null when user object is empty', () => {
		const { container } = render(
			<AppProvider user={undefined}>
				<UserLoginDisplay />
			</AppProvider>
		)
		expect(container.firstChild).toBeNull()
	})
})
