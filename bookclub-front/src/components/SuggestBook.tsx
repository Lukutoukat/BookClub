import { Card, CardContent } from '@/components/ui/card'
import { SectionHeader } from './SectionHeader'
import BookSelector from './BookSelector'
import BookCreationDialog from '@/components/book/BookCreationDialog'
import bookService from '@/services/books'
import { getErrorMessage } from '@/lib/errorMessage'
import { useNotification } from '@/context/NotificationContext'
import { useTranslation } from 'react-i18next'
import { PlusIcon } from 'lucide-react'
import { Button } from './ui/button'
import type { Book } from '@/types'

type suggestBookProps = {
	onBookAdded?: () => Promise<void> | void
	bookclubId: string
	cycle_id: string
}

export const SuggestBook = ({ onBookAdded, bookclubId, cycle_id }: suggestBookProps) => {
	const { t } = useTranslation(['pages', 'messages'])
	const { showError, showSuccess } = useNotification()

	const createAndSuggestBook = async (book: Book) => {
		try {
			await bookService.createForPropose(cycle_id, book)
		} catch (error) {
			showError(getErrorMessage(error, t('error.api.saveBook', { ns: 'messages' })))
			throw error
		}

		try {
			await onBookAdded?.()
			showSuccess(t('success.bookCreated', { ns: 'messages' }))
		} catch (error) {
			showError(getErrorMessage(error, t('error.api.saveBook', { ns: 'messages' })))
		}
	}

	return (
		<Card className="card-base overflow-visible relative z-30">
			<SectionHeader
				title={t('club.cycle.suggest.title', { ns: 'pages' })}
				description={t('club.cycle.suggest.description', { ns: 'pages' })}
				titleAction={(
					<BookCreationDialog
						onSelectBook={createAndSuggestBook}
						DialogButton={
							<Button type="button" size="sm" className="gap-1.5">
								<PlusIcon className="size-4" aria-hidden="true" />
								<span>{t('actions.createBook', { ns: 'common' })}</span>
							</Button>
						}
					/>
				)}
			/>
			<CardContent>
				<BookSelector onBookAdded={onBookAdded} bookclubId={bookclubId} />
			</CardContent>
		</Card>
	)
}
