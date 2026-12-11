import {prisma} from "../../db.ts";
import {getBook, updateBook, createBook} from "../../services/bookService.ts";

jest.mock('../../db.ts', () => ({
    prisma: {
        book: {
            findUnique: jest.fn(),
            findUniqueOrThrow: jest.fn(),
            update: jest.fn(),
            create: jest.fn(),
        },
    },
}))

const findBook = prisma.book.findUnique as jest.Mock
const findUniqueOrThrow = prisma.book.findUniqueOrThrow as jest.Mock
const updateBookDb = prisma.book.update as jest.Mock
const createBookDb = prisma.book.create as jest.Mock


describe('bookService', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('getBook returns the book', async () => {
        const book = {id: 'b1', name: 'Dune'}
        findBook.mockResolvedValue(book)
        expect(await getBook('b1')).toBe(book)
        expect(findBook).toHaveBeenCalledWith({where: {id: 'b1'}})
    })

    test('getBook returns null when not found', async () => {
        findBook.mockResolvedValue(null)
        expect(await getBook('missing')).toBeNull()
    })

    test('updateBook updates and returns the parsed book', async () => {
        const raw = {id: 'b1', name: 'X', extra_data: {helmet_id: 'helmet.1'}}
        findUniqueOrThrow.mockResolvedValue({ extra_data: {helmet_id: 'helmet.1'} })
        updateBookDb.mockResolvedValue(raw)

        const result = await updateBook('b1', {name: 'X', extra_data: {helmet_id: 'helmet.1'}})

        expect(findUniqueOrThrow).toHaveBeenCalledWith({
                where: {id: 'b1'},
                select: {extra_data: true},
        })
        expect(updateBookDb).toHaveBeenCalledWith({
            where: {id: 'b1'},
            data: expect.objectContaining({
                name: 'X',
                extra_data: {helmet_id: 'helmet.1'},
            }),
        })
        expect(result).toEqual(raw)
    })

    test('updateBook sends undefined helmet_id when extra_data is missing', async () => {
        findUniqueOrThrow.mockResolvedValue({extra_data: null})
        updateBookDb.mockResolvedValue({id: 'b1'})

        await updateBook('b1', {})

        expect(updateBookDb).toHaveBeenCalledWith(
            expect.objectContaining({
                data: expect.objectContaining({extra_data: {helmet_id: undefined}}),
            })
        )
    })

    test('updateBook throws when the db result is falsy', async () => {
        findUniqueOrThrow.mockResolvedValue({extra_data: null})
        updateBookDb.mockResolvedValue(null)
        await expect(updateBook('b1', {})).rejects.toThrow()
    })

    test('createBook creates and returns the parsed book', async () => {
        const raw = {id: 'b1', name: 'X', user_id: 'u1'}
        createBookDb.mockResolvedValue(raw)

        expect(await createBook({name: 'X'}, 'u1')).toEqual(raw)
        expect(createBookDb).toHaveBeenCalledWith({
            data: expect.objectContaining({
                name: 'X',
                user_id: 'u1',
                extra_data: {helmet_id: undefined},
            }),
        })
    })

    test('createBook returns undefined when the row cannot be parsed', async () => {
        createBookDb.mockResolvedValue({name: 'X'})
        expect(await createBook({name: 'X'}, 'u1')).toBeUndefined()
    })

    test('createBook propagates errors', async () => {
        const err = new Error('boom')
        createBookDb.mockRejectedValue(err)
        await expect(createBook({name: 'X'}, 'u1')).rejects.toBe(err)
    })
})