import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import BookItem from '@/components/BookItem'
import type {ProposedBook, SavedBook} from '@/types'
import type { VoteFields } from '@/services/vote'
import '@testing-library/jest-dom/vitest'

const mockBook = (overrides?: Partial<SavedBook>): ProposedBook => ({
	id: '1',
	isbn: '9780451524935',
	name: 'Test Book',
	author: 'Author Name',
	year: 2024,
	pages: 300,
	comment: 'This is a test book.',
	language: 'English',
	genre: 'Fiction',
	proposal_id: 'proposal-1',
	owned_by_user: true,
	...overrides
})

describe('BookItem', () => {
	beforeEach(() => {
		vi.clearAllMocks()
	})

	it('renders book metadata and shows edit/delete when not readonly or voting', () => {
		const onDelete = vi.fn(async () => {})
		const onEdit = vi.fn()
		const onVote = vi.fn(async () => {})

		render(
			<BookItem
				book={mockBook()}
				onDelete={onDelete}
				onEdit={onEdit}
				isReadOnly={false}
				isVotingPhase={false}
				onVote={onVote}
			/>
		)

		expect(screen.getByText('Test Book')).toBeInTheDocument()
		expect(screen.getByText('Author Name')).toBeInTheDocument()
		expect(screen.getByText('2024')).toBeInTheDocument()
		expect(screen.getByText('Fiction')).toBeInTheDocument()
		const editButton = screen.getByRole('button', { name: 'Edit' })
		const deleteButton = screen.getByRole('button', { name: 'Delete' })
		expect(editButton).toHaveAttribute('data-variant', 'outline')
		expect(editButton).toHaveAttribute('data-size', 'icon')
		expect(deleteButton).toHaveAttribute('data-variant', 'destructive')
		expect(editButton.parentElement).toHaveClass('ml-auto', 'flex', 'gap-2')
	})

	it('calls onEdit when Edit button is clicked', async () => {
		const onDelete = vi.fn(async () => {})
		const onEdit = vi.fn()
		const onVote = vi.fn(async () => {})
		const user = userEvent.setup()

		render(
			<BookItem
				book={mockBook()}
				onDelete={onDelete}
				onEdit={onEdit}
				isReadOnly={false}
				isVotingPhase={false}
				onVote={onVote}
			/>
		)

		await user.click(screen.getByRole('button', { name: 'Edit' }))

		expect(onEdit).toHaveBeenCalled()
	})

	it('expands and collapses book details when More/Less is clicked', async () => {
		const onDelete = vi.fn(async () => {})
		const onEdit = vi.fn()
		const onVote = vi.fn(async () => {})
		const user = userEvent.setup()

		render(
			<BookItem
				book={mockBook()}
				onDelete={onDelete}
				onEdit={onEdit}
				isReadOnly={false}
				isVotingPhase={false}
				onVote={onVote}
			/>
		)

		const moreButton = screen.getByRole('button', { name: /more/i })
		await user.click(moreButton)

		expect(screen.getByText('This is a test book.')).toBeInTheDocument()
		expect(screen.getByText('Language')).toBeInTheDocument()
		expect(screen.getByText('Pages')).toBeInTheDocument()

		await user.click(screen.getByRole('button', { name: /less/i }))
		expect(screen.queryByText('This is a test book.')).toBeNull()
	})

	it('calls onDelete when delete dialog is confirmed', async () => {
		const onDelete = vi.fn(async () => {})
		const onEdit = vi.fn()
		const onVote = vi.fn(async () => {})
		const user = userEvent.setup()

		render(
			<BookItem
				book={mockBook()}
				onDelete={onDelete}
				onEdit={onEdit}
				isReadOnly={false}
				isVotingPhase={false}
				onVote={onVote}
			/>
		)

		await user.click(screen.getByRole('button', { name: 'Delete' }))
		await user.click(screen.getByTitle('Continue'))

		expect(onDelete).toHaveBeenCalledWith('1')
	})

	it('renders voting controls and calls onVote when a vote option is selected', async () => {
		const onDelete = vi.fn(async () => {})
		const onEdit = vi.fn()
		const onVote = vi.fn(async () => {})
		const user = userEvent.setup()
		const existingVote: VoteFields = { id: 'vote-1', proposal_id: 'proposal-1', weight: 2 }

		render(
			<BookItem
				book={mockBook()}
				onDelete={onDelete}
				onEdit={onEdit}
				isReadOnly={false}
				isVotingPhase={true}
				onVote={onVote}
				existingVote={existingVote}
			/>
		)

		expect(screen.getByLabelText('Could read')).toBeChecked()

		await user.click(screen.getByLabelText('Want to read'))

		expect(onVote).toHaveBeenCalledWith('proposal-1', 3, 'vote-1')
	})

	it('renders binary voting options when binary voting system is selected', async () => {
		const onDelete = vi.fn(async () => {})
		const onEdit = vi.fn()
		const onVote = vi.fn(async () => {})
		const user = userEvent.setup()
		
		render(
			<BookItem
				book={mockBook()}
				onDelete={onDelete}
				onEdit={onEdit}
				isReadOnly={false}
				isVotingPhase={true}
				onVote={onVote}
				votingSystem="binary"
			/>
		)
		
		expect(screen.getByLabelText('Would read')).toBeInTheDocument()
		expect(screen.getByLabelText("Won't read")).toBeInTheDocument()
		expect(screen.queryByLabelText('Want to read')).toBeNull()
		expect(screen.queryByLabelText('Could read')).toBeNull()
		expect(screen.queryByLabelText("Don't want to read")).toBeNull()

		await user.click(screen.getByLabelText('Would read'))

		expect(onVote).toHaveBeenCalledWith('proposal-1', 1, null)
	})
})
