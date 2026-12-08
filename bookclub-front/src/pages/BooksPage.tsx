import {useEffect, useState} from 'react'
import {PageHeader} from '@/components/PageHeader'
import {useTranslation} from 'react-i18next'
import type {CreateSavedBook, SavedBook} from "@/types.ts";
import {Button} from "@/components/ui/button.tsx";
import {Trash2Icon} from "lucide-react";
import {BookList} from "@/components/book/BookList.tsx";
import BookCreationDialog from "@/components/book/BookCreationDialog.tsx";
import bookService from '@/services/books'
import {useNotification} from "@/context/NotificationContext.tsx";
import {getErrorMessage} from "@/lib/errorMessage.ts";
import {usePageTitle} from '@/hooks/usePageTitle'

const BooksPage = () => {
	const { t } = useTranslation("pages")
    const {showSuccess, showError} = useNotification()

    usePageTitle(t('labels.books', {ns: "common"}))

    const [books, setBooks] = useState<SavedBook[]>([])

    useEffect(() => {
        const fetchBooks = async () => {
            try {
                const savedBooks = await bookService.getAll()
                setBooks(savedBooks)
            } catch (error) {
                showError(getErrorMessage(error))
            }
        }

        void fetchBooks()
    }, [])

    const addBook = async (book: CreateSavedBook) => {

        try {
            const savedBook = await bookService.create(book)
            setBooks((books) => books.concat(savedBook))
            showSuccess(t('success.bookCreated', {ns: "messages"}))

            // eslint-disable-next-line @typescript-eslint/no-unused-vars
        } catch (error) {
            showError(t('error.api.saveBook', {ns: "messages"}))
        }
    }

    const deleteBook = async (book: SavedBook) => {
        try {
            const result = await bookService.removeFromUser(book.id);

            setBooks((books) => books.filter(b => b.id !== result.id))
            showSuccess(t('success.bookDeleted', {ns: "messages"}))

            // eslint-disable-next-line @typescript-eslint/no-unused-vars
        } catch (error) {
            showError(t('error.api.deleteBook', {ns: "messages"}))
        }
    }

	return (
		<>
			<PageHeader
				badgeText={t('labels.books', { ns: 'common'})}
				title={t('books.title')}
				description={t('books.description', { ns: 'pages' })}
			/>

			<div className="flex justify-end">
				<BookCreationDialog onSelectBook={addBook} DialogButton={
					<Button className="max-w-fit">{t('books.createNew')}</Button>
				} />
			</div>

            <BookList
                books={books}
                actions={[{id: "delete", type: "destructive", label: t("books.delete.button"), Icon: Trash2Icon, confirmation: {
                        title: t("books.delete.title"),
                        description: t("books.delete.warning"),
                        continue: t("books.delete.button")
                    }}]}
                onAction={(actionId, book) => {
                    if (actionId === "delete") {
                        void deleteBook(book)
                    }
                }}
            />
		</>
	)
}

export default BooksPage
