import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import CycleHistoryList from '@/components/CycleHistoryList'
import cycleService from '@/services/cycle'

vi.mock('@/services/cycle', () => ({
	default: {
		getClubCycles: vi.fn(),
		getLatestCycle: vi.fn(),
		create: vi.fn()
	}
}))

describe('CycleHistoryList', () => {
	beforeEach(() => {
		vi.clearAllMocks()
		vi.mocked(cycleService.getClubCycles).mockResolvedValue([])
		vi.mocked(cycleService.getLatestCycle).mockResolvedValue(undefined)
	})

	it('only shows the create-cycle action to admins', async () => {
		const { rerender } = render(<CycleHistoryList bookclubId="club-1" />)
		await waitFor(() => {
			expect(screen.queryByRole('button', { name: 'Create new cycle' })).not.toBeInTheDocument()
		})

		rerender(<CycleHistoryList bookclubId="club-1" canEditCycles />)
		await waitFor(() => {
			expect(screen.getByRole('button', { name: 'Create new cycle' })).toBeInTheDocument()
		})
	})

	it('creates a cycle and reloads the history list', async () => {
		const user = userEvent.setup()
		vi.mocked(cycleService.create).mockResolvedValue({
			id: 'cycle-new',
			bookclub_id: 'club-1'
		})

		render(<CycleHistoryList bookclubId="club-1" canEditCycles />)
		await user.click(screen.getByRole('button', { name: 'Create new cycle' }))
		await user.click(screen.getByRole('button', { name: 'Create', exact: true }))

		await waitFor(() => {
			expect(cycleService.create).toHaveBeenCalledWith({
				bookclub_id: 'club-1',
				proposalEnd: expect.any(Date),
				votingEnd: expect.any(Date),
				votingSystem: 'three-level'
			})
			expect(cycleService.getClubCycles).toHaveBeenCalledTimes(2)
		})
	})

	it('shows create errors without closing the dialog', async () => {
		const user = userEvent.setup()
		vi.mocked(cycleService.create).mockRejectedValue(new Error('Could not create cycle'))

		render(<CycleHistoryList bookclubId="club-1" canEditCycles />)
		await user.click(screen.getByRole('button', { name: 'Create new cycle' }))
		await user.click(screen.getByRole('button', { name: 'Create', exact: true }))

		expect(await screen.findByRole('alert')).toHaveTextContent('Could not create cycle')
		expect(screen.getByRole('heading', { name: 'Create new cycle' })).toBeInTheDocument()
	})
})
