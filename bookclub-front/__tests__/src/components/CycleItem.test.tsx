import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import CycleItem from '@/components/CycleItem'
import ResultService from '@/services/results'
import { type CycleFields } from '@/services/cycle'
import cycleService from '@/services/cycle'
import userEvent from '@testing-library/user-event'

vi.mock('@/services/results', () => ({
	default: {
		getWinner: vi.fn()
	}
}))

vi.mock('@/services/cycle', async (importOriginal) => {
	const actual = await importOriginal<typeof import('@/services/cycle')>()
	return {
		...actual,
		default: {
			...actual.default,
			update: vi.fn()
		}
	}
})

describe('CycleItem Component', () => {
	const mockCycle: CycleFields = {
		id: 'cycle-123',
		createdAt: '2026-06-01T00:00:00.000Z',
		proposalEnd: '2026-06-10T00:00:00.000Z',
		votingEnd: '2026-06-20T00:00:00.000Z'
	}

	beforeEach(() => {
		vi.useFakeTimers({ toFake: ['Date'] })
		vi.clearAllMocks()
	})

	afterEach(() => {
		vi.useRealTimers()
	})

	it('renders in "Suggest" status when time is before proposalEnd', () => {
		vi.setSystemTime(new Date('2026-06-05T00:00:00.000Z'))

		render(<CycleItem cycle={mockCycle} />)

		expect(screen.getByText('Suggest')).toBeInTheDocument()
		expect(screen.getByText(/1 Jun 2026/)).toBeInTheDocument()
		expect(screen.getAllByText(/10 Jun 2026/)).toHaveLength(2)
		expect(screen.getByText(/20 Jun 2026/)).toBeInTheDocument()
		expect(screen.queryByText('Winning Book:')).not.toBeInTheDocument()
	})

	it('renders in "Voting" status when time is between proposalEnd and votingEnd', () => {
		vi.setSystemTime(new Date('2026-06-15T00:00:00.000Z'))

		render(<CycleItem cycle={mockCycle} />)

		expect(screen.getByText('Voting')).toBeInTheDocument()
		expect(screen.queryByText('Winning Book:')).not.toBeInTheDocument()
	})

	it('renders in "Completed" status and fetches/displays the winning book', async () => {
		vi.setSystemTime(new Date('2026-06-25T00:00:00.000Z'))

		const mockWinner = { name: 'The Light Fantastic', score: 5 }
		vi.mocked(ResultService.getWinner).mockResolvedValueOnce(mockWinner)

		render(<CycleItem cycle={mockCycle} />)

		const winnerName = await screen.findByText(/The Light Fantastic/)
		expect(winnerName).toBeInTheDocument()

		expect(ResultService.getWinner).toHaveBeenCalledWith('cycle-123')
		expect(screen.getByText('(5 pts)')).toBeInTheDocument()
	})

	it('displays an error message if fetching the winner fails', async () => {
		vi.setSystemTime(new Date('2026-06-25T00:00:00.000Z'))

		vi.mocked(ResultService.getWinner).mockRejectedValueOnce(new Error('Network error'))

		render(<CycleItem cycle={mockCycle} />)

		const errorMessage = await screen.findByText('Error loading winner.')
		expect(errorMessage).toBeInTheDocument()
	})

	it('shows the edit control only when the viewer can edit cycles', () => {
		render(<CycleItem cycle={mockCycle} />)
		expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument()

		render(<CycleItem cycle={mockCycle} canEdit />)
		expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument()
	})

	it('updates cycle deadlines from the edit popover', async () => {
		const user = userEvent.setup()
		vi.mocked(cycleService.update).mockResolvedValue({
			...mockCycle,
			proposalEnd: new Date('2026-06-12T00:00:00.000Z')
		})

		render(<CycleItem cycle={mockCycle} canEdit />)
		await user.click(screen.getByRole('button', { name: 'Edit' }))
		expect(screen.getByRole('button', { name: 'Suggestion phase ends' })).toBeInTheDocument()
		expect(screen.getByRole('button', { name: 'Voting phase ends' })).toBeInTheDocument()
		await user.click(screen.getByRole('button', { name: 'Update' }))

		expect(cycleService.update).toHaveBeenCalledWith('cycle-123', {
			proposalEnd: expect.any(Date),
			votingEnd: expect.any(Date),
			votingSystem: 'three-level'
		})
	})

	it('confirms before changing voting system and clearing votes', async () => {
		const user = userEvent.setup()
		vi.mocked(cycleService.update).mockResolvedValue({
			...mockCycle,
			votingSystem: 'binary'
		})

		render(<CycleItem cycle={mockCycle} canEdit />)
		await user.click(screen.getByRole('button', { name: 'Edit' }))
		await user.click(screen.getByRole('combobox', { name: 'Voting system' }))
		await user.click(screen.getByRole('option', { name: 'Binary' }))
		await user.click(screen.getByRole('button', { name: 'Update' }))

		expect(await screen.findByText(/deletes all votes for this cycle/i)).toBeInTheDocument()
		expect(cycleService.update).not.toHaveBeenCalled()
		await user.click(screen.getByRole('button', { name: 'Change system and clear votes' }))
		expect(cycleService.update).toHaveBeenCalledWith('cycle-123', expect.objectContaining({ votingSystem: 'binary' }))
	})
})
