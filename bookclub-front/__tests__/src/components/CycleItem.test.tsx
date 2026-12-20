import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import CycleItem from '@/components/CycleItem'
import ResultService from '@/services/results'
import { type CycleFields } from '@/services/cycle'
import cycleService from '@/services/cycle'
import userEvent from '@testing-library/user-event'

vi.mock('@/context/NotificationContext', () => ({
	useNotification: () => ({ showError: vi.fn(), showSuccess: vi.fn() })
}))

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
		expect(screen.getByText(/Jun 1, 2026/)).toBeInTheDocument()
		expect(screen.getAllByText(/Jun 10, 2026/)).toHaveLength(2)
		expect(screen.getByText(/Jun 20, 2026/)).toBeInTheDocument()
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
		expect(screen.queryByRole('button', { name: 'Edit cycle' })).not.toBeInTheDocument()

		render(<CycleItem cycle={mockCycle} canEdit />)
		expect(screen.getByRole('button', { name: 'Edit cycle' })).toBeInTheDocument()
	})

	it('updates cycle deadlines from the edit popover', async () => {
		vi.setSystemTime(new Date('2026-06-05T00:00:00.000Z'))
		const user = userEvent.setup({
			advanceTimers: vi.advanceTimersByTime
		})
		vi.mocked(cycleService.update).mockResolvedValue({
			...mockCycle,
			proposalEnd: new Date('2026-06-12T00:00:00.000Z')
		})

		render(<CycleItem cycle={mockCycle} canEdit />)
		await user.click(screen.getByRole('button', { name: 'Edit cycle' }))
		await user.click(screen.getByRole('button', { name: /Suggestion Phase Ends/i }))
		await user.click(screen.getByRole('button', { name: /June 12th, 2026/i }))
		await user.click(screen.getAllByRole('button', { name: 'Save', exact: true }).at(-1)!)
		await user.click(screen.getByRole('button', { name: /Voting Phase Ends/i }))
		await user.click(screen.getByRole('button', { name: /June 22nd, 2026/i }))
		await user.click(screen.getAllByRole('button', { name: 'Save', exact: true }).at(-1)!)
		await user.click(screen.getByRole('button', { name: 'Save', exact: true }))

		expect(cycleService.update).toHaveBeenCalledWith('cycle-123', {
			proposalEnd: new Date('2026-06-12T00:00:00.000Z'),
			votingEnd: new Date('2026-06-22T00:00:00.000Z'),
			votingSystem: 'three-level'
		})
	}, 15000)

	it('confirms before changing voting system and clearing votes', async () => {
		const user = userEvent.setup()
		vi.mocked(cycleService.update).mockResolvedValue({
			...mockCycle,
			votingSystem: 'binary'
		})

		render(<CycleItem cycle={mockCycle} canEdit />)
		await user.click(screen.getByRole('button', { name: 'Edit cycle' }))
		await user.click(screen.getByRole('radio', { name: /Binary voting/ }))
		await user.click(screen.getByRole('button', { name: 'Save', exact: true }))

		expect(await screen.findByText(/deletes all votes for this cycle/i)).toBeInTheDocument()
		expect(cycleService.update).not.toHaveBeenCalled()
		await user.click(screen.getByRole('button', { name: 'Change system and clear votes' }))
		expect(cycleService.update).toHaveBeenCalledWith('cycle-123', expect.objectContaining({ votingSystem: 'binary' }))
	})
})
