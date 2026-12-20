import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import CycleEditDialog from '@/components/CycleEditDialog'
import cycleService, { type CycleFields } from '@/services/cycle'

const { showError, showSuccess } = vi.hoisted(() => ({
	showError: vi.fn(),
	showSuccess: vi.fn()
}))

vi.mock('@/context/NotificationContext', () => ({
	useNotification: () => ({ showError, showSuccess })
}))

vi.mock('@/services/cycle', async (importOriginal) => {
	const actual = await importOriginal<typeof import('@/services/cycle')>()
	return {
		...actual,
		default: { ...actual.default, update: vi.fn() }
	}
})

vi.mock('@/components/NewCycleSettings', () => ({
	NewCycleSettings: () => null
}))

vi.mock('@/components/RangeCalendarComponent', () => ({
	RangeCalendarComponent: () => null
}))

describe('CycleEditDialog notifications', () => {
	const cycle: CycleFields = {
		id: 'cycle-123',
		proposalEnd: new Date('2026-06-10T12:00:00.000Z'),
		votingEnd: new Date('2026-06-20T12:00:00.000Z'),
		votingSystem: 'three-level'
	}

	beforeEach(() => {
		vi.useFakeTimers({ toFake: ['Date'] })
		vi.setSystemTime(new Date('2026-06-01T12:00:00.000Z'))
		vi.clearAllMocks()
	})

	afterEach(() => {
		vi.useRealTimers()
	})

	const createUser = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
	const openEditor = async (user: ReturnType<typeof createUser>) => {
		await user.click(screen.getByRole('button', { name: 'Edit cycle' }))
	}
	const endPhase = async (user: ReturnType<typeof createUser>) => {
		await user.click(screen.getByRole('button', { name: 'End phase' }))
		await user.click(await screen.findByRole('button', { name: 'End phase' }))
	}

	it('uses event-edit spacing between the form and action buttons', async () => {
		const user = createUser()
		render(<CycleEditDialog cycle={cycle} onUpdated={vi.fn()} />)

		await openEditor(user)

		const saveButton = screen.getByRole('button', { name: 'Save', exact: true })
		expect(saveButton.parentElement).toHaveClass('flex', 'justify-end', 'gap-2')
		expect(saveButton.closest('.space-y-4')).toBeInTheDocument()
	})

	it('shows success notifications after saving and ending a phase', async () => {
		const user = createUser()
		vi.mocked(cycleService.update).mockResolvedValue(cycle)
		render(<CycleEditDialog cycle={cycle} onUpdated={vi.fn()} />)

		await openEditor(user)
		await user.click(screen.getByRole('button', { name: 'Save', exact: true }))
		await waitFor(() => expect(showSuccess).toHaveBeenCalledWith('Cycle was edited successfully.'))

		await endPhase(user)
		await waitFor(() => expect(showSuccess).toHaveBeenCalledWith('Current phase ended successfully.'))
		expect(showSuccess).toHaveBeenCalledTimes(2)
	})

	it('shows error notifications when saving and ending a phase fail', async () => {
		const user = createUser()
		vi.mocked(cycleService.update).mockRejectedValue(new Error('Update failed'))
		render(<CycleEditDialog cycle={cycle} onUpdated={vi.fn()} />)

		await openEditor(user)
		await user.click(screen.getByRole('button', { name: 'Save', exact: true }))
		await waitFor(() => expect(showError).toHaveBeenCalledWith('Update failed'))

		await user.click(screen.getByRole('button', { name: 'Cancel' }))
		await endPhase(user)
		await waitFor(() => expect(showError).toHaveBeenCalledTimes(2))
		expect(showError).toHaveBeenNthCalledWith(2, 'Update failed')
	})
})
