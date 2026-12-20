import { render, screen, waitFor } from '@/utils/test-utils'
import { describe, expect, it } from 'vitest'
import { PageLayout } from '@/components/PageLayout'

describe('PageLayout', () => {
	it('renders its content and applies the saved theme on mount', async () => {
		localStorage.setItem('theme', 'dark')

		render(<PageLayout><p>Page content</p></PageLayout>)

		expect(screen.getByText('Page content')).toBeInTheDocument()
		await waitFor(() => {
			expect(document.documentElement).toHaveClass('dark')
			expect(document.documentElement.style.colorScheme).toBe('dark')
		})
	})
})
