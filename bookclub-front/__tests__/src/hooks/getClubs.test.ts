import { renderHook, waitFor, act } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import bookClubService from '@/services/bookclubs'
import { useGetClubs } from '@/hooks/getClubs'

vi.mock('@/services/bookclubs', () => ({
	default: {
		getAll: vi.fn()
	}
}))

const mockGetAll = vi.mocked(bookClubService.getAll)

describe('useGetClubs', () => {
	beforeEach(() => {
		vi.clearAllMocks()
	})

	it('loads clubs and reloads them when the list is mutated', async () => {
		const clubs = [{ id: 'club-1', name: 'Readers' }]
		mockGetAll.mockResolvedValue(clubs)
		const { result } = renderHook(() => useGetClubs())

		await waitFor(() => {
			expect(result.current.isLoading).toBe(false)
			expect(result.current.bookClubs).toEqual(clubs)
		})

		act(() => result.current.listMutated())
		await waitFor(() => expect(mockGetAll).toHaveBeenCalledTimes(2))
		expect(result.current.errorMessage).toBeNull()
	})

	it('exposes an error when loading clubs fails', async () => {
		mockGetAll.mockRejectedValue(new Error('Network error'))
		const { result } = renderHook(() => useGetClubs())

		await waitFor(() => {
			expect(result.current.isLoading).toBe(false)
			expect(result.current.errorMessage).toBe('Failed to load bookclubs.')
		})
	})
})
