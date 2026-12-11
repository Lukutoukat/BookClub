import * as z from 'zod'
import {prisma} from "../db.ts";

// -- Schemas --

const bookExtraDataSchema = z.object({
    helmet_id: z.string("helmet.id")
                    .regex(/^helmet\.\d+$/) // helmet.12345
                    .optional()
                    .nullish()
                    .catch(undefined) // undefined if invalid ID
})

const bookSchema = z.object({
    id: z.string(),
    name: z.string().nullish(),
    author: z.string().nullish(),
    year: z.int().nullish(),
    isbn: z.string().nullish(),
    pages: z.int().nonnegative().nullish(),
    comment: z.string().nullish(),
    language: z.string().nullish(),
    genre: z.string().nullish(),
    user_id: z.string().nullish(),
    extra_data: bookExtraDataSchema.nullish()
})

const createBookSchema = bookSchema.omit({user_id: true, id: true}).extend({
    name: z.string() // Make name required for creation requests
})

const updateBookSchema = bookSchema.omit({ id: true, user_id: true})
const safeBookSchema = bookSchema.omit({ user_id: true })

export { updateBookSchema }

// -- Types --

export type Book = z.infer<typeof bookSchema>
export type CreateBook = z.infer<typeof createBookSchema>
export type BookUpdateRequest = z.infer<typeof updateBookSchema>
export type SafeBook = z.infer<typeof safeBookSchema>

// -- Methods --

/**
 * Parses an unknown object into a standard book.
 */
export function parseBook(book: unknown): Book | undefined {
    const parseResult = bookSchema.safeParse(book)
    return parseResult.success ? parseResult.data : undefined
}

/**
 * Parses an unknown object into a book object used to create a book
 */
export function parseCreateBook(book: unknown): CreateBook | undefined {
    const parseResult = createBookSchema.safeParse(book)
    return parseResult.success ? parseResult.data : undefined
}

/**
 * Parses a book into a safe book, which can be safely passed to a user.
 */
export function toSafeBook(book: Book): SafeBook {
    return safeBookSchema.parse(book)
}

/**
 * Get a book from the database by its ID.
 */
export async function getBook(bookId: string) {
    return await prisma.book.findUnique({
        where: {id: bookId}
    })
}

/**
 * Update a book by the given ID.
 * Throws an error if the book was not found.
 */
export async function updateBook(bookId: string, book: BookUpdateRequest) {
    const existing = await prisma.book.findUniqueOrThrow({
        where: {id: bookId},
        select: {extra_data: true},
    });

    const result = await prisma.book.update({
        where: {id: bookId},
        data: {
            isbn: book.isbn,
            name: book.name,
            author: book.author,
            year: book.year,
            pages: book.pages,
            comment: book.comment,
            language: book.language,
            genre: book.genre,
            extra_data: {
                ...(existing.extra_data as object),
                ...book.extra_data,
            }
        }
    })

    if (!result)
        throw new Error("Book did not exist")

    return parseBook(result)!
}

/**
 * Create a new book in the database
 *
 * @param newBook Details of the book to create
 * @param userId The user that will own the book
 */
export async function createBook(newBook: CreateBook, userId: string): Promise<Book> {
    try {
        const created = await prisma.book.create({
            data: {
                isbn: newBook.isbn,
                name: newBook.name,
                author: newBook.author,
                year: newBook.year,
                pages: newBook.pages,
                comment: newBook.comment,
                language: newBook.language,
                genre: newBook.genre,
                extra_data: {
                    helmet_id: newBook.extra_data?.helmet_id
                },
                user_id: userId
            }
        })

        return parseBook(created)!
    } catch (error) {
        throw error
    }
}

