import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import BookClubSettingsPage from '@/pages/BookClubSettingsPage'

vi.mock('react-router-dom', async (importOriginal) => {
	const actual = await importOriginal<typeof import('react-router-dom')>()
	return { ...actual, useParams: () => ({ bookclubId: 'club-1' }) }
})

const CurrentSettingsRoute = () => {
	const location = useLocation()
	return <div>{location.pathname + location.search}</div>
}

describe('BookClubSettingsPage', () => {
	it('redirects the legacy settings URL to the club Settings tab', async () => {
		render(
			<MemoryRouter initialEntries={['/bookclubsettings/club-1']}>
				<Routes>
					<Route
						path="/bookclubsettings/:bookclubId"
						element={<BookClubSettingsPage />}
					/>
					<Route
						path="/club/:bookclubId"
						element={<CurrentSettingsRoute />}
					/>
				</Routes>
			</MemoryRouter>
		)

		expect(await screen.findByText('/club/club-1?tab=settings')).toBeInTheDocument()
	})
})
