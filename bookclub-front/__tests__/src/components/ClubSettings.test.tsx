import { render, screen, waitFor } from '@/utils/test-utils'
import userEvent from '@testing-library/user-event'
import { BrowserRouter } from 'react-router-dom'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { AxiosError } from 'axios'

import ClubSettings from '@/components/ClubSettings'
import bookclubmembersService from '@/services/bookclubmembers'
import ClubSettingsDisplay from '@/components/ClubSettingsDisplay'
import bookclubService from '@/services/bookclubs'
import { useNotification } from '@/context/NotificationContext.tsx'

vi.mock('@/services/bookclubmembers')
vi.mock('@/services/bookclubs')

const mockNavigate = vi.fn()

vi.mock('react-router-dom', async () => {
	const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom')
	return { ...actual, useNavigate: () => mockNavigate }
})

describe('ClubSettings', () => {
	beforeEach(() => {
		vi.clearAllMocks()
	})

	it('renders join club form and create club link', () => {
		render(<ClubSettings />)

		expect(screen.getByText('Clubs')).toBeDefined()
		expect(screen.getByLabelText(/join with a code/i)).toBeDefined()
		expect(screen.getByRole('button', { name: /join/i })).toBeDefined()

		const createLink = screen.getByRole('link', { name: /create/i })
		expect(createLink.getAttribute('href')).toBe('/create')
	})

	it('shows validation message when invite code is not 5 characters', async () => {
		const user = userEvent.setup()

		render(<ClubSettings />)

		await user.type(screen.getByLabelText(/join with a code/i), 'abc')
		await user.click(screen.getByRole('button', { name: /join/i }))

		expect(screen.getByText('Enter a 5-character code.')).toBeDefined()

		expect(bookclubmembersService.create).not.toHaveBeenCalled()
	})

	it('submits invite code in uppercase when code is valid', async () => {
		const user = userEvent.setup()

		vi.mocked(bookclubmembersService.create).mockResolvedValue({} as any)

		render(<ClubSettings />)

		await user.type(screen.getByLabelText(/join with a code/i), 'abcde')
		await user.click(screen.getByRole('button', { name: /join/i }))

		await waitFor(() => {
			expect(bookclubmembersService.create).toHaveBeenCalledWith({
				invite_code: 'ABCDE',
				user_role: 1
			})
		})
	})

	it('shows API error message returned by backend', async () => {
		const user = userEvent.setup()

		const error = new AxiosError()
		error.response = {
			data: {
				error: 'Invalid invite code.'
			}
		} as any

		vi.mocked(bookclubmembersService.create).mockRejectedValue(error)

		render(<ClubSettings />)

		await user.type(screen.getByLabelText(/join with a code/i), 'abcde')
		await user.click(screen.getByRole('button', { name: /join/i }))

		await waitFor(() => {
			expect(screen.getByText('Invalid invite code.')).toBeDefined()
		})
	})

	it('shows generic registration failed message for axios errors without error data', async () => {
		const user = userEvent.setup()

		vi.mocked(bookclubmembersService.create).mockRejectedValue(new AxiosError('Request failed'))

		render(<ClubSettings />)

		await user.type(screen.getByLabelText(/join with a code/i), 'abcde')
		await user.click(screen.getByRole('button', { name: /join/i }))

		await waitFor(() => {
			expect(screen.getByText('Registration failed.')).toBeDefined()
		})
	})

	it('calls bookclubService.remove and navigates after delete', async () => {
		vi.mocked(bookclubmembersService.getByClubId).mockResolvedValue([])
		vi.mocked(bookclubService.remove).mockResolvedValue(undefined)
		vi.mocked(bookclubService.get).mockResolvedValue({
    	id: '1',
    	name: 'Test Club',
    	proposalLimit: null
	})

		render(<ClubSettingsDisplay bookclubId="1" />)

		const deleteButton = screen.getByRole('button', { name: /Delete club/i })
		deleteButton.click()

		const continueButton = await screen.findByTitle('Continue')
		continueButton.click()

		await waitFor(() => {
			expect(bookclubService.remove).toHaveBeenCalledWith('1')
			expect(mockNavigate).toHaveBeenCalledWith('/home', { replace: true })
		})
	})

		it('shows error toast when deletion fails', async () => {
			vi.mocked(bookclubService.get).mockResolvedValue({
				id: '1',
				name: 'Test Club',
				proposalLimit: null
			})

			vi.mocked(bookclubmembersService.getByClubId).mockResolvedValue([])
			vi.mocked(bookclubService.remove).mockRejectedValue(new Error('Timed out'))

			render(<ClubSettingsDisplay bookclubId="1" />)
			;(await screen.findByRole('button', { name: /Delete club/i })).click()
			;(await screen.findByText('Delete')).click()

			expect(await screen.findByText('Failed to delete club: Timed out')).toBeDefined()
			expect(mockNavigate).not.toHaveBeenCalled()
		})

	it('shows unexpected error message for non-axios errors', async () => {
		const user = userEvent.setup()

		vi.mocked(bookclubmembersService.create).mockRejectedValue(new Error('Something went wrong'))

		render(<ClubSettings />)

		await user.type(screen.getByLabelText(/join with a code/i), 'abcde')
		await user.click(screen.getByRole('button', { name: /join/i }))

		await waitFor(() => {
			expect(screen.getByText('Unexpected error occurred.')).toBeDefined()
		})
	})
})
