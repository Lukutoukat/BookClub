import { render, screen } from '@/utils/test-utils'
import { PageMenu } from '@/components/PageMenu'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mobileState = vi.hoisted(() => ({ isMobile: false }))

vi.mock('@/hooks/use-mobile', () => ({
	useIsMobile: () => mobileState.isMobile
}))

describe('PageMenu', () => {
	beforeEach(() => {
		mobileState.isMobile = false
	})

	it('uses the desktop sidebar when not on mobile', () => {
		render(<PageMenu><p>Page content</p></PageMenu>)

		expect(screen.getByRole('navigation', { name: 'Primary navigation' })).toBeInTheDocument()
		expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/home')
		expect(screen.getByText('Page content')).toBeInTheDocument()
	})

	it('uses the mobile navbar on mobile', () => {
		mobileState.isMobile = true
		render(<PageMenu><p>Page content</p></PageMenu>)

		expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/home')
		expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute('href', '/settings')
		expect(screen.getByText('Page content')).toBeInTheDocument()
	})
})
