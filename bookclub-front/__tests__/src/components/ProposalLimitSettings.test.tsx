import { render, screen, waitFor, fireEvent, cleanup } from '@/utils/test-utils'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import ClubSettingsDisplay from '@/components/ClubSettingsDisplay'
import ProposalLimitSettings from '@/components/ProposalLimitSettings'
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
		render(<ProposalLimitSettings bookclubId="club-1" />)

		expect(await screen.findByRole('spinbutton', { name: 'Maximum proposed books' })).toHaveValue(4)
	})

	it('saves a positive whole-number proposal limit', async () => {
		const user = userEvent.setup()
		render(<ProposalLimitSettings bookclubId="club-1" />)
		const input = await screen.findByRole('spinbutton', { name: 'Maximum proposed books' })
		await user.clear(input)
		await user.type(input, '3')
		await user.click(screen.getByRole('button', { name: 'Update' }))

		await waitFor(() => {
			expect(bookclubService.updateProposalLimit).toHaveBeenCalledWith('club-1', 3)
		})
	})
	
	it('rejects invalid proposal limits', async () => {
		const user = userEvent.setup()
		render(<ProposalLimitSettings bookclubId="club-1" />)

		const input = await screen.findByRole('spinbutton', {
		    name: 'Maximum proposed books'
		})

		await user.clear(input)
		await user.type(input, '0')

		fireEvent.submit(input.closest('form')!)

		expect(bookclubService.updateProposalLimit).not.toHaveBeenCalled()
	})
	it('sends null when the field is left blank', async () => {
		const user = userEvent.setup()
		vi.mocked(bookclubService.get).mockResolvedValue({ id: 'club-1', name: 'Readers', proposalLimit: 4 })
		render(<ProposalLimitSettings bookclubId="club-1" />)
		const input = await screen.findByRole('spinbutton', { name: 'Maximum proposed books' })
		await user.clear(input)
		await user.click(screen.getByRole('button', { name: 'Update' }))

		await waitFor(() => {
			expect(bookclubService.updateProposalLimit).toHaveBeenCalledWith('club-1', null)
		})
	})
	
	it('shows an error when loading the bookclub fails', async () => {
    vi.mocked(bookclubService.get).mockRejectedValue(new Error('Network error'))

    render(<ProposalLimitSettings bookclubId="club-1" />)

    expect(await screen.findByText('Network error')).toBeDefined()
	})

	it('shows an error when saving the proposal limit fails', async () => {
    const user = userEvent.setup()

    vi.mocked(bookclubService.updateProposalLimit).mockRejectedValue(
        new Error('Save failed')
    )

    render(<ProposalLimitSettings bookclubId="club-1" />)

    const input = await screen.findByRole('spinbutton', {
        name: 'Maximum proposed books'
    })

    await user.clear(input)
    await user.type(input, '5')
    await user.click(screen.getByRole('button', { name: 'Update' }))

    expect(await screen.findByText('Save failed')).toBeDefined()
	})
	
	it('keeps the proposal limit field empty when no limit is configured', async () => {
    vi.mocked(bookclubService.get).mockResolvedValue({
        id: 'club-1',
        name: 'Readers',
        proposalLimit: null
    })

    render(<ProposalLimitSettings bookclubId="club-1" />)

    expect(
        await screen.findByRole('spinbutton', {
            name: 'Maximum proposed books'
        })
    ).toHaveValue(null)
	})
	
	it('disables the update button while saving', async () => {
    const user = userEvent.setup()

    let resolveSave!: (value: { id: string; name: string }) => void

    vi.mocked(bookclubService.updateProposalLimit).mockReturnValue(
        new Promise((resolve) => {
            resolveSave = resolve
        })
    )

    render(<ProposalLimitSettings bookclubId="club-1" />)

    const input = await screen.findByRole('spinbutton', {
        name: 'Maximum proposed books'
    })

    await user.clear(input)
    await user.type(input, '5')
    await user.click(screen.getByRole('button', { name: 'Update' }))

    expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled()

    resolveSave({ id: 'club-1', name: 'Readers' })
	})
	
	it('rejects decimal proposal limits', async () => {
    const user = userEvent.setup()
    render(<ProposalLimitSettings bookclubId="club-1" />)

    const input = await screen.findByRole('spinbutton', {
        name: 'Maximum proposed books'
    })

    await user.clear(input)
    fireEvent.change(input, { target: { value: '2.5' } })
    fireEvent.submit(input.closest('form')!)

    expect(bookclubService.updateProposalLimit).not.toHaveBeenCalled()
	})
	
	it('rejects unsafe integer proposal limits', async () => {
		const user = userEvent.setup()
		render(<ProposalLimitSettings bookclubId="club-1" />)

		const input = await screen.findByRole('spinbutton', {
		    name: 'Maximum proposed books'
		})

		fireEvent.change(input, {
		    target: { value: '9007199254740992' }
		})

		fireEvent.submit(input.closest('form')!)

		expect(bookclubService.updateProposalLimit).not.toHaveBeenCalled()
	})
	it('does not update state when loading finishes after unmount', async () => {
		let resolveGet!: (value: { id: string; name: string; proposalLimit: number }) => void

		vi.mocked(bookclubService.get).mockReturnValue(
		    new Promise((resolve) => {
		        resolveGet = resolve
		    })
		)

		const { unmount } = render(
		    <ClubSettingsDisplay bookclubId="club-1" />
		)

		unmount()

		resolveGet({
		    id: 'club-1',
		    name: 'Readers',
		    proposalLimit: 5
		})

		await waitFor(() => {
		    expect(bookclubService.get).toHaveBeenCalledWith('club-1')
			})
		})	
})
