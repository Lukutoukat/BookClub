import axios from 'axios'
import { test, expect, vi, describe, it, beforeEach, afterEach } from 'vitest'
import type { Mocked } from 'vitest'
import cycle from '@/services/cycle'

vi.mock('axios')

const mockedAxios = axios as Mocked<typeof axios>

const mockCycle = {
	id: '1',
	bookclub_id: 'bookclub_1'
}

beforeEach(() => {
	vi.useFakeTimers()
	vi.setSystemTime(new Date('2026-01-10T00:00:00Z'))
})

afterEach(() => {
	vi.useRealTimers()
})

describe('getLatestCycle returns the latest cycle', () => {
	it('returns proposal phase when proposalEnd is in the future', async () => {
		const mockCycleWithDates = {
			...mockCycle,
			proposalEnd: '2026-01-20T00:00:00Z',
			votingEnd: '2026-01-30T00:00:00Z',
			votingSystem: 'binary'
		}

		mockedAxios.get.mockResolvedValue({
			data: mockCycleWithDates
		})

		mockedAxios.get.mockResolvedValue({
			data: mockCycleWithDates
		})

		const result = await cycle.getLatestCycle(mockCycle.bookclub_id)

		expect(result).toEqual({
			...mockCycleWithDates,
			phase: 'proposal'
		})
	})

	it('returns voting phase when proposalEnd is in the past and votingEnd is in the future', async () => {
		const mockCycleWithDates = {
			...mockCycle,
			proposalEnd: '2026-01-01T00:00:00Z',
			votingEnd: '2026-01-30T00:00:00Z'
		}

		mockedAxios.get.mockResolvedValue({
			data: mockCycleWithDates
		})

		mockedAxios.get.mockResolvedValue({
			data: mockCycleWithDates
		})

		const result = await cycle.getLatestCycle(mockCycle.bookclub_id)

		expect(result).toEqual({
			...mockCycleWithDates,
			phase: 'voting'
		})
	})

	it('returns over phase when votingEnd is in the past', async () => {
		const mockCycleWithDates = {
			...mockCycle,
			proposalEnd: '2026-01-01T00:00:00Z',
			votingEnd: '2026-01-05T00:00:00Z'
		}

		mockedAxios.get.mockResolvedValue({
			data: mockCycleWithDates
		})

		mockedAxios.get.mockResolvedValue({
			data: mockCycleWithDates
		})

		const result = await cycle.getLatestCycle(mockCycle.bookclub_id)

		expect(result).toEqual({
			...mockCycleWithDates,
			phase: 'over'
		})
	})

	it('returns undefined when no cycle is found', async () => {
		mockedAxios.get.mockResolvedValue({
			data: null
		})
		
		const result = await cycle.getLatestCycle(mockCycle.bookclub_id)

		expect(result).toBeUndefined()
	})
})

describe('endLatestCyclePhase ends the latest cycle phase', () => {
	it('ends proposal phase when proposalEnd is in the future', async () => {
		const mockCycleWithDates = {
			...mockCycle,
			proposalEnd: '2026-01-01T00:00:00Z',
			votingEnd: '2026-01-30T00:00:00Z'
		}

		const updatedCycle = {
			...mockCycle,
			proposalEnd: '2026-01-10T00:00:00Z'
		}

		mockedAxios.get.mockResolvedValue({
			data: mockCycleWithDates
		})

		mockedAxios.put.mockResolvedValue({
			data: updatedCycle
		})

		const result = await cycle.endLatestCyclePhase(mockCycle.bookclub_id)

		expect(mockedAxios.put).toHaveBeenCalled()
		expect(result).toEqual(updatedCycle)
	})

	it('ends voting phase when proposalEnd is in the past and votingEnd the future', async () => {
		const mockCycleWithDates = {
			...mockCycle,
			proposalEnd: '2026-01-01T00:00:00Z',
			votingEnd: '2026-01-30T00:00:00Z'
		}

		const updatedCycle = {
			...mockCycle,
			votingEnd: '2026-01-10T00:00:00Z'
		}

		mockedAxios.get.mockResolvedValue({
			data: mockCycleWithDates
		})

		mockedAxios.put.mockResolvedValue({
			data: updatedCycle
		})

		const result = await cycle.endLatestCyclePhase(mockCycle.bookclub_id)

		expect(mockedAxios.put).toHaveBeenCalled()
		expect(result).toEqual(updatedCycle)
	})
})

test('create returns created cycle', async () => {
	mockedAxios.post.mockResolvedValue({
		data: mockCycle
	})

	const result = await cycle.create(mockCycle)

	expect(result).toEqual(mockCycle)
})

test('update sends cycle changes to the cycle endpoint', async () => {
	const updatedCycle = {
		...mockCycle,
		proposalEnd: new Date('2026-01-20T12:00:00Z'),
		votingEnd: new Date('2026-01-30T12:00:00Z'),
		votingSystem: 'binary'
	}
	mockedAxios.put.mockResolvedValue({ data: updatedCycle })

	const changes = {
		proposalEnd: updatedCycle.proposalEnd,
		votingEnd: updatedCycle.votingEnd,
		votingSystem: updatedCycle.votingSystem
	}
	const result = await cycle.update('1', changes)

	expect(mockedAxios.put).toHaveBeenCalledWith('/api/cycles/1', changes, expect.any(Object))
	expect(result).toEqual(updatedCycle)
})
