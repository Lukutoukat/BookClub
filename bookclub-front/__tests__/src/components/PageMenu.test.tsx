import { render, screen } from '@/utils/test-utils'
import { PageMenu } from '@/components/PageMenu'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mobileState = vi.hoisted(() => ({ isMobile: false as boolean | undefined }))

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

	it('provides all four navigation items on desktop', () => {
		render(<PageMenu><p>Page content</p></PageMenu>)

		expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/home')
		expect(screen.getByRole('link', { name: 'Books' })).toHaveAttribute('href', '/books')
		expect(screen.getByRole('link', { name: 'Create' })).toHaveAttribute('href', '/create')
		expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute('href', '/settings')
	})

	it('uses the mobile navbar on mobile', () => {
		mobileState.isMobile = true
		render(<PageMenu><p>Page content</p></PageMenu>)

		expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/home')
		expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute('href', '/settings')
		expect(screen.getByText('Page content')).toBeInTheDocument()
	})

	it('uses the desktop sidebar while mobile state is undefined', () => {
		mobileState.isMobile = undefined
		render(<PageMenu><p>Page content</p></PageMenu>)

		expect(screen.getByRole('navigation', { name: 'Primary navigation' })).toBeInTheDocument()
	})
})
