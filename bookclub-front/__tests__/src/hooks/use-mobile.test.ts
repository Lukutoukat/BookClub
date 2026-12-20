import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useIsMobile } from '@/hooks/use-mobile'

describe('useIsMobile', () => {
	afterEach(() => {
		vi.restoreAllMocks()
	})

	it('updates at the mobile breakpoint and removes its listener on unmount', async () => {
		let handleChange: (() => void) | undefined
		const removeEventListener = vi.fn()
		const mediaQuery = {
			matches: false,
			media: '(max-width: 1278px)',
			onchange: null,
			addListener: vi.fn(),
			removeListener: vi.fn(),
			addEventListener: vi.fn((_event: string, listener: () => void) => {
				handleChange = listener
			}),
			removeEventListener,
			dispatchEvent: vi.fn(() => true)
		}
		vi.spyOn(window, 'matchMedia').mockReturnValue(mediaQuery)
		Object.defineProperty(window, 'innerWidth', { configurable: true, value: 500 })

		const { result, unmount } = renderHook(() => useIsMobile())
		await waitFor(() => expect(result.current).toBe(true))

		Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1300 })
		act(() => handleChange?.())
		await waitFor(() => expect(result.current).toBe(false))

		unmount()
		expect(removeEventListener).toHaveBeenCalledWith('change', expect.any(Function))
	})
})
