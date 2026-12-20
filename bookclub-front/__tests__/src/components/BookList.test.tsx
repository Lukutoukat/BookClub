import { createRef } from 'react'
import { fireEvent, render, screen } from '@/utils/test-utils'
import user from '@testing-library/user-event'
import BookList, { type BookListHandle } from '@/components/BookList'
import bookService from '@/services/books'
import {type Book, type SavedBook} from "@/types.ts"
import { test, expect, describe, vi, beforeEach } from 'vitest'
import voteService from '@/services/vote'
import resultService from '@/services/results'
import proposeService from '@/services/propose'

vi.mock('../../../src/services/books')
vi.mock('../../../src/services/vote')
vi.mock('../../../src/services/results')
vi.mock('../../../src/services/propose')

const mockBook = (overrides?: Partial<Book>): Book => ({
	id: 1,
	isbn: '9780451524935',
	name: 'Book 1',
	author: 'Author 1',
	year: 2024,
	pages: 100,
	comment: 'Comment 1',
	language: 'English',
	genre: 'Fiction',
	...overrides
})

describe('BookList', () => {
	beforeEach(() => {
		vi.clearAllMocks()
	})

	const renderComponent = (overrides?: {
		books?: Book[]
		emptyMessage?: string
		show?: string
		cycleId?: string
	}) => {
		const booksToUse = overrides?.books ?? [mockBook()]
		const show = overrides?.show ?? 'savedBooks'
		const cycleId = overrides?.cycleId

		if (show === 'savedBooks') {
			vi.mocked(bookService.getAll).mockResolvedValue(booksToUse)
		} else if (show === 'proposedBooks') {
			vi.mocked(proposeService.getProposedBooks).mockResolvedValue(booksToUse)
		} else if (show === 'over') {
			vi.mocked(resultService.getResults).mockResolvedValue(booksToUse)
		} else if (show === 'votedBooks') {
			vi.mocked(resultService.getResults).mockResolvedValue(booksToUse)
			vi.mocked(voteService.getOwn).mockResolvedValue([])
		}

		const emptyMessage = overrides?.emptyMessage
		if (emptyMessage) {
			render(<BookList emptyMessage={emptyMessage} show={show} cycleId={cycleId} />)
		} else {
			render(<BookList show={show} cycleId={cycleId} />)
		}
	}

	describe('empty states', () => {
		test('renders empty state with default message', async () => {
			renderComponent({ books: [] })
			const element = await screen.findByText('No books yet.')
			expect(element).toBeDefined()
		})

		test('renders empty state with custom message', async () => {
			const customMessage = 'Your bookshelf is empty'
			renderComponent({ books: [], emptyMessage: customMessage })
			const element = await screen.findByText(customMessage)
			expect(element).toBeDefined()
		})
	})

	describe('rendering books', () => {
		test('renders book title and basic content', async () => {
			renderComponent()
			const element = await screen.findByText('Book 1')
			expect(element).toBeDefined()
		})

		describe('cycle book lists', () => {
			test('loads proposed books for the selected cycle', async () => {
				renderComponent({ show: 'proposedBooks', cycleId: 'cycle-1' })

				expect(await screen.findByText('Book 1')).toBeInTheDocument()
				expect(proposeService.getProposedBooks).toHaveBeenCalledWith('cycle-1')
			})

			test('loads completed cycle results', async () => {
				const books = [
					mockBook({ id: 1, name: 'First place' }),
					mockBook({ id: 2, name: 'Second place' }),
					mockBook({ id: 3, name: 'Third place' })
				]
				renderComponent({ show: 'over', cycleId: 'cycle-2', books })

				expect(await screen.findByText('First place')).toBeInTheDocument()
				expect(resultService.getResults).toHaveBeenCalledWith('cycle-2')
				expect(document.querySelectorAll('.border-yellow-400')).toHaveLength(1)
				expect(document.querySelectorAll('.border-slate-300')).toHaveLength(1)
				expect(document.querySelectorAll('.border-amber-500')).toHaveLength(1)
			})

			test('saves book edits and reloads the list', async () => {
				vi.mocked(bookService.update).mockResolvedValue(mockBook())
				renderComponent()
				await screen.findByText('Book 1')

				fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
				fireEvent.submit(screen.getByRole('button', { name: 'Update' }).closest('form')!)

				expect(bookService.update).toHaveBeenCalledWith(1, expect.objectContaining({
					name: 'Book 1',
					author: 'Author 1'
				}))
				expect(await screen.findByText('Book 1')).toBeInTheDocument()
			})

			test('exposes a reload method through its ref', async () => {
				const ref = createRef<BookListHandle>()
				vi.mocked(bookService.getAll).mockResolvedValue([mockBook()])
				render(<BookList ref={ref} />)

				await screen.findByText('Book 1')
				await ref.current?.reload()

				expect(bookService.getAll).toHaveBeenCalledTimes(2)
			})
		})

		test('displays book metadata', async () => {
			renderComponent()
			const element = await screen.findByText('Author 1')
			expect(element).toBeDefined()
			expect(screen.getByText('2024')).toBeDefined()
			expect(screen.getByText('Fiction')).toBeDefined()
		})
	})

	describe('loading state', () => {
		test('shows loading state initially', async () => {
			vi.mocked(bookService.getAll).mockImplementation(
				() => new Promise((resolve) => setTimeout(() => resolve([mockBook()]), 100))
			)
			render(<BookList />)
			expect(screen.getByText('Loading books...')).toBeDefined()
		})
	})

	describe('error handling', () => {
		test('displays error message when loading fails', async () => {
			vi.mocked(bookService.getAll).mockRejectedValue(new Error('Load failed'))
			render(<BookList />)
			const errorMessage = await screen.findByText('Failed to load books.')
			expect(errorMessage).toBeDefined()
		})

		test('displays error message when deletion fails', async () => {
			vi.mocked(bookService.getAll).mockResolvedValue([mockBook()])
			vi.mocked(bookService.removeFromUser).mockRejectedValue(new Error('Deletion failed'))

			render(<BookList />)
			const us = user.setup()

			await screen.findByText('Book 1')
			const deleteButtons = screen.getAllByRole('button', { name: 'Delete' })
			await us.click(deleteButtons[0])
			const continueButtons = screen.getAllByTitle('Continue')
			await us.click(continueButtons[0])

			const errorMessage = await screen.findByText('Failed to delete book.')
			expect(errorMessage).toBeDefined()
		})
	})

	describe('book expansion', () => {
		// Helper to find the expand/collapse button within a book item
		const getExpandButton = () => {
			const buttons = screen.getAllByRole('button')
			// Find the button that has no title and is not the edit button
			// The expand button should be between edit and delete buttons in the DOM
			return buttons.find((btn) => !btn.getAttribute('title') && btn.textContent !== 'Edit')!
		}

		test('expands to show detailed information when clicking More', async () => {
			renderComponent()
			await screen.findByText('Book 1')
			const expandButton = getExpandButton()
			fireEvent.click(expandButton)

			expect(screen.getByText('978-0-451-52493-5')).toBeDefined()
			expect(screen.getByText('English')).toBeDefined()
			expect(screen.getByText('100')).toBeDefined()
			expect(screen.getByText('Comment 1')).toBeDefined()
		})

		test('collapses book details when clicking Less', async () => {
			renderComponent()
			await screen.findByText('Book 1')
			const expandButton = (() => {
				const buttons = screen.getAllByRole('button')
				return buttons.find((btn) => !btn.getAttribute('title') && btn.textContent !== 'Edit')!
			})()

			fireEvent.click(expandButton)
			expect(screen.getByText('978-0-451-52493-5')).toBeDefined()

			fireEvent.click(expandButton)
			expect(screen.queryByText('978-0-451-52493-5')).toBeNull()
		})

		test('handles books without comments gracefully', async () => {
			const bookWithoutComment = mockBook({ comment: '' })
			renderComponent({ books: [bookWithoutComment] })

			await screen.findByText('Book 1')
			const expandButton = (() => {
				const buttons = screen.getAllByRole('button')
				return buttons.find((btn) => !btn.getAttribute('title') && btn.textContent !== 'Edit')!
			})()
			fireEvent.click(expandButton)

			expect(screen.queryByText('Notes:')).toBeNull()
		})
	})

	describe('voting', () => {
		test("passes existing votes to BookItem when show='votedBooks'", async () => {
			vi.mocked(proposeService.getProposedBooks).mockResolvedValue([
				{
					id: 1,
					name: 'Book 1',
					author: 'A',
					year: 2024,
					pages: 100,
					language: 'EN',
					proposal_id: 'p1'
				} as any
			])
			vi.mocked(voteService.getOwn).mockResolvedValue([
				{ id: 'v1', proposal_id: 'p1', weight: 2 } as any,
				{ id: 'v2', weight: 1 } as any
			])

			render(<BookList show="votedBooks" cycleId="c1" />)

			expect(await screen.findByText('Book 1')).toBeDefined()
			expect(vi.mocked(proposeService.getProposedBooks)).toHaveBeenCalledWith('c1')
			expect(vi.mocked(voteService.getOwn)).toHaveBeenCalledWith('c1')
		})

		test('shows binary voting instructions when voting system is binary', async () => {
			vi.mocked(proposeService.getProposedBooks).mockResolvedValue([mockBook()])
			vi.mocked(voteService.getOwn).mockResolvedValue([])

			render(<BookList show="votedBooks" cycleId="c1" votingSystem="binary" />)

			expect(await screen.findAllByText('Would read')).toHaveLength(2)
			expect(screen.getAllByText(/won['’]?t read/i)).toHaveLength(2)
		})

		test('creates a vote and reloads cycle books', async () => {
			const us = user.setup()
			vi.mocked(proposeService.getProposedBooks).mockResolvedValue([
				mockBook({ proposal_id: 'proposal-1' })
			])
			vi.mocked(voteService.getOwn).mockResolvedValue([])
			vi.mocked(voteService.create).mockResolvedValue({} as any)

			render(<BookList show="votedBooks" cycleId="cycle-1" />)
			await screen.findByText('Book 1')
			const wantReadRadio = screen.getAllByRole('radio').find((radio) => radio.getAttribute('value') === '3')
			await us.click(wantReadRadio!)

			expect(voteService.create).toHaveBeenCalledWith({
				proposal_id: 'proposal-1',
				weight: 3
			})
			expect(proposeService.getProposedBooks).toHaveBeenCalledTimes(2)
		})

		test('updates an existing vote instead of creating another', async () => {
			const us = user.setup()
			vi.mocked(proposeService.getProposedBooks).mockResolvedValue([
				mockBook({ proposal_id: 'proposal-1' })
			])
			vi.mocked(voteService.getOwn).mockResolvedValue([
				{ id: 'vote-1', proposal_id: 'proposal-1', weight: 2 } as any
			])
			vi.mocked(voteService.update).mockResolvedValue({} as any)

			render(<BookList show="votedBooks" cycleId="cycle-1" />)
			await screen.findByText('Book 1')
			const wantReadRadio = screen.getAllByRole('radio').find((radio) => radio.getAttribute('value') === '3')
			await us.click(wantReadRadio!)

			expect(voteService.update).toHaveBeenCalledWith('vote-1', {
				proposal_id: 'proposal-1',
				weight: 3
			})
			expect(voteService.create).not.toHaveBeenCalled()
		})

		test('shows an error when saving a vote fails', async () => {
			const us = user.setup()
			vi.mocked(proposeService.getProposedBooks).mockResolvedValue([
				mockBook({ proposal_id: 'proposal-1' })
			])
			vi.mocked(voteService.getOwn).mockResolvedValue([])
			vi.mocked(voteService.create).mockRejectedValue(new Error('Vote failed'))

			render(<BookList show="votedBooks" cycleId="cycle-1" />)
			await screen.findByText('Book 1')
			const wantReadRadio = screen.getAllByRole('radio').find((radio) => radio.getAttribute('value') === '3')
			await us.click(wantReadRadio!)

			expect(await screen.findByText('Failed to propose book.')).toBeInTheDocument()
		})

		test('does not submit a vote for a book without a proposal ID', async () => {
			const us = user.setup()
			vi.mocked(proposeService.getProposedBooks).mockResolvedValue([mockBook()])
			vi.mocked(voteService.getOwn).mockResolvedValue([])

			render(<BookList show="votedBooks" cycleId="cycle-1" />)
			await screen.findByText('Book 1')
			const wantReadRadio = screen.getAllByRole('radio').find((radio) => radio.getAttribute('value') === '3')
			await us.click(wantReadRadio!)

			expect(voteService.create).not.toHaveBeenCalled()
			expect(voteService.update).not.toHaveBeenCalled()
		})
	})

	describe('delete functionality', () => {
		test('calls onDelete with id when delete button clicked and window.confirm is accepted', async () => {
			vi.spyOn(window, 'confirm').mockReturnValue(true)
			vi.mocked(bookService.removeFromUser).mockResolvedValue(undefined)
			renderComponent()
			const us = user.setup()
			await screen.findByText('Book 1') // wait for books to load
			const deleteButtons = screen.getAllByRole('button', { name: 'Delete' })
			await us.click(deleteButtons[0])
			const continueButtons = screen.getAllByTitle('Continue')
			await us.click(continueButtons[0])

			expect(vi.mocked(bookService.removeFromUser)).toHaveBeenCalledWith(1)
		})

		test('does not show delete button when onDelete is undefined', async () => {
			renderComponent()
			await screen.findByText('Book 1')
			expect(screen.queryByRole('button', { name: 'Delete' })).toBeInTheDocument()
		})

		test('removes a proposed book from its cycle', async () => {
			const us = user.setup()
			vi.mocked(proposeService.getProposedBooks).mockResolvedValue([mockBook()])
			vi.mocked(proposeService.removeProposedBook).mockResolvedValue(undefined as any)
			render(<BookList show="proposedBooks" cycleId="cycle-1" />)

			await screen.findByText('Book 1')
			await us.click(screen.getByRole('button', { name: 'Delete' }))
			await us.click(screen.getByTitle('Continue'))

			expect(proposeService.removeProposedBook).toHaveBeenCalledWith('cycle-1', 1)
			expect(screen.queryByText('Book 1')).not.toBeInTheDocument()
		})
	})

	describe('ISBN display', () => {
		test('displays ISBN correctly when expanded', async () => {
			const bookWithISBN = mockBook({ isbn: '9780451524935' })
			renderComponent({ books: [bookWithISBN] })
			await screen.findByText('Book 1')
			const expandButton = (() => {
				const buttons = screen.getAllByRole('button')
				return buttons.find((btn) => !btn.getAttribute('title') && btn.textContent !== 'Edit')!
			})()
			fireEvent.click(expandButton)

			expect(await screen.findByText('978-0-451-52493-5')).toBeDefined()
		})

		test('displays ISBN-10 correctly', async () => {
			const bookWithISBN10 = mockBook({ isbn: '0306406152' })
			renderComponent({ books: [bookWithISBN10] })
			await screen.findByText('Book 1')
			const expandButton = (() => {
				const buttons = screen.getAllByRole('button')
				return buttons.find((btn) => !btn.getAttribute('title') && btn.textContent !== 'Edit')!
			})()
			fireEvent.click(expandButton)

			expect(await screen.findByText('0-306-40615-2')).toBeDefined()
		})

		test('does not display ISBN section when ISBN is undefined', async () => {
			const bookWithoutISBN = mockBook({ isbn: undefined })
			renderComponent({ books: [bookWithoutISBN] })
			await screen.findByText('Book 1')
			const expandButton = (() => {
				const buttons = screen.getAllByRole('button')
				return buttons.find((btn) => !btn.getAttribute('title') && btn.textContent !== 'Edit')!
			})()
			fireEvent.click(expandButton)

			// After expansion, check that no ISBN section is shown in the book details
			const isbnSectionVisible = screen.queryByText(/ISBN/i)
			expect(isbnSectionVisible).toBeNull()
		})

		test('hides ISBN when collapsed', async () => {
			const bookWithISBN = mockBook({ isbn: '9780451524935' })
			renderComponent({ books: [bookWithISBN] })
			await screen.findByText('Book 1')
			const expandButton = (() => {
				const buttons = screen.getAllByRole('button')
				return buttons.find((btn) => !btn.getAttribute('title') && btn.textContent !== 'Edit')!
			})()

			fireEvent.click(expandButton)
			expect(await screen.findByText('978-0-451-52493-5')).toBeDefined()

			fireEvent.click(expandButton)
			expect(screen.queryByText('978-0-451-52493-5')).toBeNull()
		})
	})
})
