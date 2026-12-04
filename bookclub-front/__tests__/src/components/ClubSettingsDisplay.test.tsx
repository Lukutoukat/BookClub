import { render, screen, waitFor, fireEvent } from '@/utils/test-utils'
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

describe('ClubSettingsDisplay', () => {
    beforeEach(() => {
        vi.clearAllMocks()

        vi.mocked(bookclubService.get).mockResolvedValue({
            id: 'club-1',
            name: 'Readers',
            proposalLimit: 4
        })

        vi.mocked(bookclubmembersService.getByClubId).mockResolvedValue([])

        vi.mocked(bookclubService.updateProposalLimit).mockResolvedValue({
            id: 'club-1',
            name: 'Readers'
        })
    })

    it('loads the saved proposal limit', async () => {
        render(<ClubSettingsDisplay bookclubId="club-1" />)

        expect(
            await screen.findByRole('spinbutton', {
                name: 'Maximum proposed books'
            })
        ).toHaveValue(4)
    })

    it('shows an error when loading the club fails', async () => {
        vi.mocked(bookclubService.get).mockRejectedValue(
            new Error('Network error')
        )

        render(<ClubSettingsDisplay bookclubId="club-1" />)

        expect(await screen.findByText('Network error')).toBeInTheDocument()
    })

    it('does not show a limit when no limit is configured', async () => {
        vi.mocked(bookclubService.get).mockResolvedValue({
            id: 'club-1',
            name: 'Readers',
            proposalLimit: null
        })

        render(<ClubSettingsDisplay bookclubId="club-1" />)

        expect(
            await screen.findByRole('spinbutton', {
                name: 'Maximum proposed books'
            })
        ).toHaveValue(null)
    })

    it('updates the proposal limit successfully', async () => {
        const user = userEvent.setup()

        render(<ClubSettingsDisplay bookclubId="club-1" />)

        const input = await screen.findByRole('spinbutton', {
            name: 'Maximum proposed books'
        })

        await user.clear(input)
        await user.type(input, '6')
        await user.click(screen.getByRole('button', { name: 'Update' }))

        await waitFor(() => {
            expect(bookclubService.updateProposalLimit).toHaveBeenCalledWith(
                'club-1',
                6
            )
        })
    })

    it('rejects invalid proposal limits', async () => {
        const user = userEvent.setup()

        render(<ClubSettingsDisplay bookclubId="club-1" />)

        const input = await screen.findByRole('spinbutton', {
            name: 'Maximum proposed books'
        })

        await user.clear(input)
        fireEvent.change(input, { target: { value: '0' } })
        fireEvent.submit(input.closest('form')!)

        expect(bookclubService.updateProposalLimit).not.toHaveBeenCalled()
    })

    it('shows an error when saving the proposal limit fails', async () => {
        const user = userEvent.setup()

        vi.mocked(bookclubService.updateProposalLimit).mockRejectedValue(
            new Error('Save failed')
        )

        render(<ClubSettingsDisplay bookclubId="club-1" />)

        const input = await screen.findByRole('spinbutton', {
            name: 'Maximum proposed books'
        })

        await user.clear(input)
        await user.type(input, '5')
        await user.click(screen.getByRole('button', { name: 'Update' }))

        expect(await screen.findByText('Save failed')).toBeInTheDocument()
    })

    it('sends null when the proposal limit is cleared', async () => {
        const user = userEvent.setup()

        render(<ClubSettingsDisplay bookclubId="club-1" />)

        const input = await screen.findByRole('spinbutton', {
            name: 'Maximum proposed books'
        })

        await user.clear(input)
        await user.click(screen.getByRole('button', { name: 'Update' }))

        await waitFor(() => {
            expect(bookclubService.updateProposalLimit).toHaveBeenCalledWith(
                'club-1',
                null
            )
        })
    })

    it('handles navigation errors when clicking Back', async () => {
        const user = userEvent.setup()

        mockNavigate.mockRejectedValueOnce(new Error('Navigation failed'))

        render(<ClubSettingsDisplay bookclubId="club-1" />)

        await user.click(screen.getByRole('button', { name: 'Back' }))

        expect(mockNavigate).toHaveBeenCalledWith('/club/club-1')
    })
})

