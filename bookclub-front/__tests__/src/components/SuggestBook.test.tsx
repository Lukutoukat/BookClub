import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SuggestBook } from '@/components/SuggestBook'
import bookService from '@/services/books'
import { useNotification } from '@/context/NotificationContext'

const selectionFailed = vi.hoisted(() => vi.fn())

vi.mock('@/components/BookSelector', () => ({
	__esModule: true,
	default: () => <div>BookSelectorMock</div>
}))

vi.mock('@/components/book/BookCreationDialog', () => ({
	__esModule: true,
	default: ({
		DialogButton,
		onSelectBook
	}: any) => <div data-testid="BookCreationDialogMock">
		{DialogButton}
		<button onClick={() => void onSelectBook({name: 'New book', author: 'A'}).catch(selectionFailed)}>
			Select book
		</button>
	</div>
}))

vi.mock('@/services/books')
vi.mock('@/context/NotificationContext', () => ({
	useNotification: vi.fn()
}))

describe('SuggestBook', () => {
	const showError = vi.fn()
	const showSuccess = vi.fn()
	const onBookAdded = vi.fn()

	beforeEach(() => {
		vi.clearAllMocks()
		vi.mocked(bookService.createForPropose).mockResolvedValue({id: 'book-1', name: 'New book'})
		vi.mocked(useNotification).mockReturnValue({showError, showSuccess})
	})

	it('renders BookSelector and the Books page creation dialog in the header', () => {
		render(<SuggestBook onBookAdded={onBookAdded} bookclubId="club1" cycle_id="cycle1" />)

		expect(screen.getByText('BookSelectorMock')).toBeInTheDocument()
		const createBookButton = screen.getByRole('button', { name: /Create a new book/i })
		expect(createBookButton).toBeInTheDocument()
		expect(createBookButton.closest('[data-slot="card-header"]')).toBeInTheDocument()
		expect(createBookButton.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
		expect(screen.getByTestId('BookCreationDialogMock')).toContainElement(createBookButton)
	})

	it('creates and suggests a selected book for the current cycle', async () => {
		render(<SuggestBook onBookAdded={onBookAdded} bookclubId="club1" cycle_id="cycle1" />)
		await userEvent.click(screen.getByRole('button', {name: 'Select book'}))

		await vi.waitFor(() => {
			expect(bookService.createForPropose).toHaveBeenCalledWith('cycle1', {
				name: 'New book',
				author: 'A'
			})
		})
		expect(onBookAdded).toHaveBeenCalledOnce()
		expect(showSuccess).toHaveBeenCalledOnce()
	})

	it('shows an error when creating and suggesting the selected book fails', async () => {
		vi.mocked(bookService.createForPropose).mockRejectedValueOnce(new Error('Save failed'))
		render(<SuggestBook onBookAdded={onBookAdded} bookclubId="club1" cycle_id="cycle1" />)

		await userEvent.click(screen.getByRole('button', {name: 'Select book'}))

		await vi.waitFor(() => {
			expect(showError).toHaveBeenCalledWith('Save failed')
		})
		expect(onBookAdded).not.toHaveBeenCalled()
		expect(selectionFailed).toHaveBeenCalledWith(expect.objectContaining({message: 'Save failed'}))
	})

	it('does not report a saved book as unsaved when refreshing fails', async () => {
		onBookAdded.mockRejectedValueOnce(new Error('Refresh failed'))
		render(<SuggestBook onBookAdded={onBookAdded} bookclubId="club1" cycle_id="cycle1" />)

		await userEvent.click(screen.getByRole('button', {name: 'Select book'}))

		await vi.waitFor(() => expect(showError).toHaveBeenCalledWith('Refresh failed'))
		expect(selectionFailed).not.toHaveBeenCalled()
	})
})
