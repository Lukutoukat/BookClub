import { render, screen, waitFor } from '@/utils/test-utils'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import ClubSettingsDisplay from '@/components/ClubSettingsDisplay'
import bookclubService from '@/services/bookclubs'
import bookclubmembersService from '@/services/bookclubmembers'

vi.mock('@/services/bookclubs')
vi.mock('@/services/bookclubmembers')

const mockNavigate = vi.fn()
vi.mock('react-router-dom', async () => {
	const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom')
	return { ...actual, useNavigate: () => mockNavigate }
})

describe('ClubSettingsDisplay proposal limit', () => {
	beforeEach(() => {
		vi.clearAllMocks()
		vi.mocked(bookclubService.get).mockResolvedValue({ id: 'club-1', name: 'Readers', proposalLimit: null })
		vi.mocked(bookclubmembersService.getByClubId).mockResolvedValue([])
		vi.mocked(bookclubService.updateProposalLimit).mockResolvedValue({ id: 'club-1', name: 'Readers' })
	})

	it('loads and displays the saved proposal limit', async () => {
		vi.mocked(bookclubService.get).mockResolvedValue({ id: 'club-1', name: 'Readers', proposalLimit: 4 })
		render(<ClubSettingsDisplay bookclubId="club-1" />)

		expect(await screen.findByRole('spinbutton', { name: 'Maximum proposed books' })).toHaveValue(4)
	})

	it('saves a positive whole-number proposal limit', async () => {
		const user = userEvent.setup()
		render(<ClubSettingsDisplay bookclubId="club-1" />)
		const input = await screen.findByRole('spinbutton', { name: 'Maximum proposed books' })
		await user.clear(input)
		await user.type(input, '3')
		await user.click(screen.getByRole('button', { name: 'Update' }))

		await waitFor(() => {
			expect(bookclubService.updateProposalLimit).toHaveBeenCalledWith('club-1', 3)
		})
	})

	it('sends null when the field is left blank', async () => {
		const user = userEvent.setup()
		vi.mocked(bookclubService.get).mockResolvedValue({ id: 'club-1', name: 'Readers', proposalLimit: 4 })
		render(<ClubSettingsDisplay bookclubId="club-1" />)
		const input = await screen.findByRole('spinbutton', { name: 'Maximum proposed books' })
		await user.clear(input)
		await user.click(screen.getByRole('button', { name: 'Update' }))

		await waitFor(() => {
			expect(bookclubService.updateProposalLimit).toHaveBeenCalledWith('club-1', null)
		})
	})
})
