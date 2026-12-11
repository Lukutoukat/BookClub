import { render, screen } from '@/utils/test-utils'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { PageMenu } from '@/components/PageMenu'
import { useIsMobile } from '@/hooks/use-mobile'

vi.mock('@/hooks/use-mobile', () => ({
	useIsMobile: vi.fn()
}))

vi.mock('@/components/AppNavbar', () => ({
	AppNavbar: ({ children, menuItems }: any) => (
		<div data-testid="app-navbar">
			{menuItems.map((item: any) => (
				<div key={item.to}>{item.label}</div>
			))}
			{children}
		</div>
	)
}))

vi.mock('@/components/AppSidebar', () => ({
	AppSidebar: ({ children, menuItems }: any) => (
		<div data-testid="app-sidebar">
			{menuItems.map((item: any) => (
				<div key={item.to}>{item.label}</div>
			))}
			{children}
		</div>
	)
}))

describe('PageMenu', () => {
	beforeEach(() => {
		vi.clearAllMocks()
	})

	it('renders AppNavbar on mobile', () => {
		vi.mocked(useIsMobile).mockReturnValue(true)

		render(
			<PageMenu>
				<div>Page content</div>
			</PageMenu>
		)

		expect(screen.getByTestId('app-navbar')).toBeInTheDocument()
		expect(screen.queryByTestId('app-sidebar')).not.toBeInTheDocument()
		expect(screen.getByText('Page content')).toBeInTheDocument()
	})

	it('renders AppSidebar on desktop', () => {
		vi.mocked(useIsMobile).mockReturnValue(false)

		render(
			<PageMenu>
				<div>Page content</div>
			</PageMenu>
		)

		expect(screen.getByTestId('app-sidebar')).toBeInTheDocument()
		expect(screen.queryByTestId('app-navbar')).not.toBeInTheDocument()
		expect(screen.getByText('Page content')).toBeInTheDocument()
	})

	it('renders AppSidebar when mobile state is undefined', () => {
		vi.mocked(useIsMobile).mockReturnValue(undefined)

		render(
			<PageMenu>
				<div>Page content</div>
			</PageMenu>
		)

		expect(screen.getByTestId('app-sidebar')).toBeInTheDocument()
		expect(screen.queryByTestId('app-navbar')).not.toBeInTheDocument()
	})

	it('provides all four navigation items', () => {
		vi.mocked(useIsMobile).mockReturnValue(false)

		render(
			<PageMenu>
				<div>Page content</div>
			</PageMenu>
		)

		expect(screen.getByText('Home')).toBeInTheDocument()
		expect(screen.getByText('Books')).toBeInTheDocument()
		expect(screen.getByText('Create')).toBeInTheDocument()
		expect(screen.getByText('Settings')).toBeInTheDocument()
	})
})

