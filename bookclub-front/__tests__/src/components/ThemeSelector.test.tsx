import { render, screen } from '@/utils/test-utils'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import ThemeSelector from '@/components/ThemeSelector'

describe('ThemeSelector', () => {
	beforeEach(() => {
		localStorage.clear()
		document.documentElement.classList.remove('dark')
		document.documentElement.style.colorScheme = ''
	})

	it('applies and saves the selected theme', async () => {
		const user = userEvent.setup()
		render(<ThemeSelector />)

		await user.click(screen.getByRole('button', { name: 'Dark' }))
		expect(document.documentElement).toHaveClass('dark')
		expect(document.documentElement.style.colorScheme).toBe('dark')
		expect(localStorage.getItem('theme')).toBe('dark')

		await user.click(screen.getByRole('button', { name: 'Light' }))
		expect(document.documentElement).not.toHaveClass('dark')
		expect(document.documentElement.style.colorScheme).toBe('light')
		expect(localStorage.getItem('theme')).toBe('light')
	})
})
