import {useEffect, useState} from 'react'
import {PageHeader} from '@/components/PageHeader'
import {useTranslation} from 'react-i18next'
import type {CreateSavedBook, SavedBook} from "@/types.ts";
import {Button} from "@/components/ui/button.tsx";
import {Pencil, Trash2Icon} from "lucide-react";
import {BookList} from "@/components/book/BookList.tsx";
import BookCreationDialog from "@/components/book/BookCreationDialog.tsx";
import bookService from '@/services/books'
import {useNotification} from "@/context/NotificationContext.tsx";
import {getErrorMessage} from "@/lib/errorMessage.ts";
import {usePageTitle} from '@/hooks/usePageTitle'
import BookEditDialog from "@/components/book/BookEditDialog.tsx";

const BooksPage = () => {
	const { t } = useTranslation("pages")
    const {showSuccess, showError} = useNotification()
    const [editedBook, setEditedBook] = useState<SavedBook | undefined>(undefined)
    const [books, setBooks] = useState<SavedBook[]>([])

    usePageTitle(t('labels.books', {ns: "common"}))

    const fetchBooks = async () => {
        try {
            const savedBooks = await bookService.getAll()
            setBooks(savedBooks)
        } catch (error) {
            showError(getErrorMessage(error))
        }
    }

    const addBook = async (book: CreateSavedBook) => {
        try {
            const savedBook = await bookService.create(book)
            setBooks((books) => books.concat(savedBook))
            showSuccess(t('success.bookCreated', {ns: "messages"}))
        } catch (error) {
            showError(t('error.api.saveBook', {ns: "messages"}))
            throw error
        }
    }

    const updateBook = async (bookId: string, book: CreateSavedBook) => {
        try {
            await bookService.update(bookId, book)
            void fetchBooks()
            showSuccess(t('success.bookEdited', {ns: "messages"}))
        } catch {
            showError(t('error.api.editBook', {ns: "messages"}))
        }
    }

    const deleteBook = async (book: SavedBook) => {
        try {
            const result = await bookService.removeFromUser(book.id);

            setBooks((books) => books.filter(b => b.id !== result.id))
            showSuccess(t('success.bookDeleted', {ns: "messages"}))

        } catch {
            showError(t('error.api.deleteBook', {ns: "messages"}))
        }
    }

    const finishBookEdit = (book: CreateSavedBook) => {
        const editedBookId = editedBook?.id
        if (editedBookId) {
            const isUnchanged = (Object.keys(book) as (keyof CreateSavedBook)[])
                .every((key) => (book[key] ?? null) === (editedBook[key] ?? null))
            if (!isUnchanged)
                void updateBook(editedBookId, book)
        }
        setEditedBook(undefined)
        void fetchBooks()
    }

    const beginBookEdit = (book: SavedBook) => {
        setEditedBook(book)
    }

    useEffect(() => {
        void fetchBooks()
    }, [])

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

            <BookEditDialog
                bookToEdit={editedBook}
                open={editedBook !== undefined}
                onOpenChange={() => setEditedBook(undefined)}
                onEdit={finishBookEdit}
            />

            <BookList
                books={books}
                actions={[
                    {
                        id: "edit",
                        type: "outline",
                        label: '',
                        Icon: Pencil
                    },
                    {
                        id: "delete",
                        type: "destructive",
                        label: t("books.delete.button"),
                        Icon: Trash2Icon,
                        confirmation: {
                            title: t("books.delete.title"),
                            description: t("books.delete.warning"),
                            continue: t("books.delete.button")
                        }
                    },
                ]}
                onAction={(actionId, book) => {
                    if (actionId === "delete") {
                        void deleteBook(book)
                    }
                    if (actionId === "edit") {
                        void beginBookEdit(book)
                    }
                }}
            />
		</>
	)
}

export default BooksPage
