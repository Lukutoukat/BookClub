import { useState, useEffect, forwardRef, useImperativeHandle, useRef } from 'react'

import bookService from '@/services/books'
import {type Book, bookHasProposalId, type SavedBook} from "@/types.ts"
import proposeService from '@/services/propose'
import voteService, { type VoteFields } from '@/services/vote'
import resultService from '@/services/results'
import { Card, CardContent } from '@/components/ui/card'
import { SectionHeader } from './SectionHeader'
import BookForm from './BookForm'
import BookItem from './BookItem'
import { useNotification } from '@/context/NotificationContext'
import { useTranslation } from 'react-i18next'

export interface BookListHandle {
	reload: () => Promise<void>
}

interface BookListProps {
	emptyMessage?: string
	show?: string
	cycleId?: string
	description?: string
	votingSystem?: string
}

const BookList = forwardRef<BookListHandle, BookListProps>((props, ref) => {
	const { t } = useTranslation()
	const {
		emptyMessage = t('books.saved.empty', { ns: 'pages' }),
		show = 'savedBooks',
		cycleId = 'nocycle',
		description = t('club.cycle.bookList.defaultDescription', { ns: 'pages' }),
		votingSystem = 'three-level'
	} = props

	const [books, setBooks] = useState<SavedBook[]>([])
	const [isLoading, setIsLoading] = useState(true)
	const [errorMessage, setErrorMessage] = useState<string | null>(null)
	const [isShowingBookForm, setIsShowingBookForm] = useState<Book | null>(null)
	const bookFormRef = useRef<HTMLDivElement>(null)
	const isVotingPhase = show === 'votedBooks'
	const isReadOnly = show === 'over'
	const [votes, setVotes] = useState<VoteFields[]>([])
	const [refreshOnVote, setRefreshOnVote] = useState(false)
	const { showSuccess } = useNotification()

	const votesByProposalId = votes.reduce(
		(acc, vote) => {
			if (vote.proposal_id) acc[vote.proposal_id] = vote
			return acc
		},
		{} as Record<string, VoteFields>
	)

	const loadBooks = async () => {
		try {
			setErrorMessage(null)
			if (show === 'proposedBooks') {
				const loadedBooks = await proposeService.getProposedBooks(cycleId)
				setBooks(loadedBooks)
			}
			if (show === 'votedBooks') {
				const loadedBooks = await proposeService.getProposedBooks(cycleId)
				const loadedVotes = await voteService.getOwn(cycleId)
				setBooks(loadedBooks)
				setVotes(loadedVotes)
			}
			if (show === 'over') {
				const loadedBooks = await resultService.getResults(cycleId)
				setBooks(loadedBooks)
			}
			if (show === 'savedBooks') {
				const loadedBooks = await bookService.getAll()
				setBooks(loadedBooks)
			}
		} catch {
			setErrorMessage(t('error.api.loadBooks', { ns: 'messages' }))
		} finally {
			setIsLoading(false)
		}
	}

	useImperativeHandle(
		ref,
		() => ({
			reload: loadBooks
		}),
		[]
	)

	useEffect(() => {
		void loadBooks()
	}, [refreshOnVote])

	useEffect(() => {
		if (isShowingBookForm && bookFormRef.current) {
			bookFormRef.current.scrollIntoView({
				behavior: 'smooth',
				block: 'start'
			})
		}
	}, [isShowingBookForm])

	const deleteBook = async (id: string) => {
		try {
			if (show === 'savedBooks') await bookService.removeFromUser(id)
			if (show === 'proposedBooks') await proposeService.removeProposedBook(cycleId, id)
			setBooks((currentBooks) => currentBooks.filter((book) => book.id !== id))
			showSuccess(t('success.bookProposed', { ns: 'messages' }))
		} catch {
			setErrorMessage(t('error.api.deleteBook', { ns: 'messages' }))
		}
	}

	const toggleBookForm = (book: Book) => {
		setIsShowingBookForm((currentBook) => (currentBook ? null : book))
	}

	const submitVote = async (proposalId: string, weight: number, voteId: string | null) => {
		try {
			if (voteId) {
				await voteService.update(voteId, { proposal_id: proposalId, weight })
			} else {
				await voteService.create({
					proposal_id: proposalId,
					weight
				})
				setRefreshOnVote(!refreshOnVote)
			}
		} catch {
					setErrorMessage(t('error.api.proposeBook', { ns: 'messages' }))
		}
	}

	const bookCount = books.length

	if (isLoading) {
		return (
			<Card className="card-base">
				<SectionHeader title={`${description}: ${bookCount}`} />
				<CardContent className="card-content">
					<div className="text-sm text-muted-foreground text-center py-6">{t('neutral.loadingBooks', { ns: 'messages' })}</div>
				</CardContent>
			</Card>
		)
	}

	if (errorMessage) {
		return (
			<Card className="card-base">
				<SectionHeader title={t('books.saved.title', { ns: 'pages' })} description={`${description} ${bookCount}`} />
				<CardContent className="card-content">
					<div className="padding-2 bg-destructive/10 border border-destructive/30 rounded text-destructive text-sm">
						{errorMessage}
					</div>
				</CardContent>
			</Card>
		)
	}

	if (books.length === 0) {
		return (
			<Card className="card-base">
				<SectionHeader title={`${description} (${bookCount})`} />
				<CardContent className="card-content">
					<div className="text-sm text-muted-foreground text-center py-6">{emptyMessage}</div>
				</CardContent>
			</Card>
		)
	}

	return (
		<>
			{isShowingBookForm ? (
				<div ref={bookFormRef}>
					<BookForm
						title={t('books.form.editTitle', { ns: 'pages' })}
						description={t('books.form.editDescription', { ns: 'pages' })}
						bookToEdit={isShowingBookForm}
						onBookAdded={loadBooks}
						buttonText={t('actions.update')}
						buttonAction={() => setIsShowingBookForm(null)}
						secondaryButtonText={t('actions.cancel')}
						secondaryButtonAction={() => setIsShowingBookForm(null)}
						className="overflow-visible card-base"
						cycle_id=""
					/>
				</div>
			) : (
				<Card className="card-base grow relative z-10">
					<SectionHeader title={`${description} (${bookCount})`} />
					{isVotingPhase && (
						<div className="text-xs sm:text-sm text-muted-foreground mb-3 px-6 space-y-">
							{votingSystem === 'three-level' && (
								<>
									<p>
										<span className="font-medium text-foreground">{t('books.votes.wantToRead', { ns: 'pages' })}</span> = 3 {t('labels.points')}
									</p>
									<p>
										<span className="font-medium text-foreground">{t('books.votes.couldRead', { ns: 'pages' })}</span> = 2 {t('labels.points')}
									</p>
									<p>
										<span className="font-medium text-foreground">{t('books.votes.dontWantToRead', { ns: 'pages' })}</span> = 0 {t('labels.points')}
									</p>
								</>
							)}
							{votingSystem === 'binary' && (
								<>
									<p>
										<span className="font-medium text-foreground">{t('books.votes.wouldRead', { ns: 'pages' })}</span> = 1 {t('labels.points')}
									</p>
									<p>
										<span className="font-medium text-foreground">{t('books.votes.wontRead', { ns: 'pages' })}</span> = 0 {t('labels.points')}
									</p>
								</>
							)}
							<br />
							<p>	
								<span>{t('books.votes.hint', { ns: 'pages' })}</span>
							</p>
						</div>
					)}

					<CardContent className="card-content">
						<div className="space-y-3">
							{books.map((book, index) => {
								let podium: 'first' | 'second' | 'third' | null = null

								if (show === 'over') {
									if (index === 0) podium = 'first'
									if (index === 1) podium = 'second'
									if (index === 2) podium = 'third'
								}

								return (
									<BookItem
										key={book.id}
										book={book}
										podium={podium}
										onDelete={deleteBook}
										onEdit={() => toggleBookForm(book)}
										isReadOnly={isReadOnly}
										isVotingPhase={isVotingPhase}
										onVote={submitVote}
										existingVote={
											bookHasProposalId(book) ? votesByProposalId[book.proposal_id] : undefined
										}
										votingSystem={votingSystem}
									/>
								)
							})}
						</div>
					</CardContent>
				</Card>
			)}
		</>
	)
})

BookList.displayName = 'BookList'

export default BookList
