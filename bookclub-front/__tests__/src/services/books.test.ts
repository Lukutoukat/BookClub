import axios from 'axios'
import type {Mocked} from 'vitest'
import {beforeEach, describe, expect, test, vi} from 'vitest'
import books from '../../../src/services/books'
import type {SavedBook} from '@/types'

vi.mock('axios')

vi.mock('@/services/auth', () => ({
    getAuthConfig: () => ({headers: {Authorization: null}}),
}))

vi.mock('@/services/book-providers/finna', () => ({
    resolveBookCoverUrl: vi.fn(),
}))

const mockedAxios = axios as Mocked<typeof axios>

const authConfig = expect.objectContaining({
    headers: expect.objectContaining({Authorization: null}),
})

const mockBook: SavedBook = {
    id: '1',
    isbn: '1234567890',
    name: 'Book 1',
    author: 'Author 1',
    year: 2020,
    pages: 100,
    comment: 'Comment 1',
    language: 'English',
    genre: 'Fiction',
}

describe('books service', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    describe('getAll', () => {
        test('calls GET /api/books and returns the data', async () => {
            mockedAxios.get.mockResolvedValue({data: [mockBook]})

            const result = await books.getAll()

            expect(mockedAxios.get).toHaveBeenCalledWith('/api/books', authConfig)
            expect(result).toEqual([mockBook])
        })

        test('returns an empty array when there are no books', async () => {
            mockedAxios.get.mockResolvedValue({data: []})
            expect(await books.getAll()).toEqual([])
        })
    })

    describe('getPreviousSuggestions', () => {
        test('calls the previousSuggestions endpoint', async () => {
            mockedAxios.get.mockResolvedValue({data: [mockBook]})

            const result = await books.getPreviousSuggestions()

            expect(mockedAxios.get).toHaveBeenCalledWith(
                '/api/books/previousSuggestions',
                authConfig
            )
            expect(result).toEqual([mockBook])
        })
    })

    describe('create', () => {
        test('posts to /api/books and returns the created book', async () => {
            const payload = {...mockBook}
            mockedAxios.post.mockResolvedValue({data: mockBook})

            const result = await books.create(payload)

            expect(mockedAxios.post).toHaveBeenCalledWith('/api/books', payload, authConfig)
            expect(result).toEqual(mockBook)
        })
    })

    describe('createForPropose', () => {
        test('posts to the cycle-scoped endpoint', async () => {
            mockedAxios.post.mockResolvedValue({data: mockBook})

            const result = await books.createForPropose('cycle-1', mockBook)

            expect(mockedAxios.post).toHaveBeenCalledWith(
                '/api/books/cycle-1',
                mockBook,
                authConfig
            )
            expect(result).toEqual(mockBook)
        })
    })

    describe('update', () => {
        test('puts to the book-scoped endpoint', async () => {
            mockedAxios.put.mockResolvedValue({data: mockBook})

            const result = await books.update('1', mockBook)

            expect(mockedAxios.put).toHaveBeenCalledWith('/api/books/1', mockBook, authConfig)
            expect(result).toEqual(mockBook)
        })
    })

    describe('removeFromUser', () => {
        test('puts to the remove endpoint with an empty body', async () => {
            mockedAxios.put.mockResolvedValue({data: mockBook})

            await books.removeFromUser('1')

            expect(mockedAxios.put).toHaveBeenCalledWith('/api/books/1/remove', {}, authConfig)
        })

        test('uses the id passed in the URL', async () => {
            mockedAxios.put.mockResolvedValue({data: mockBook})

            await books.removeFromUser('abc-123')

            expect(mockedAxios.put).toHaveBeenCalledWith(
                '/api/books/abc-123/remove',
                {},
                authConfig
            )
        })
    })
})