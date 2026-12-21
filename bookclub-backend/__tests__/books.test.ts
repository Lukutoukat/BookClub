/// <reference types="jest" />

import request from 'supertest'
import jwt from 'jsonwebtoken'

jest.mock('../db.ts', () => ({
  prisma: {
    book: {
      findMany: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn()
    },
    cycle: {
      findUnique: jest.fn()
    },
    bookClubMembers: {
      findFirst: jest.fn()
    },
    bookClub: {
      findUnique: jest.fn()
    },
    bookProposed: {
      create: jest.fn(),
      count: jest.fn()
    },
    user: {
      findUnique: jest.fn()
    }
  }
}))

jest.mock('../services/bookService.ts', () => ({
  ...jest.requireActual('../services/bookService.ts'),
  getBook: jest.fn(),
  updateBook: jest.fn()
}))

import { app } from '../index.ts'
import { prisma } from '../db.ts'
import {getBook, updateBook} from '../services/bookService.ts'

const mockBook_1 = {
  id: '1',
  isbn: '1234567890',
  name: 'Book 1',
  author: 'Author 1',
  year: 2024,
  pages: 100,
  comment: 'Comment 1',
  language: 'English',
  genre: 'Fiction',
  user_id: '1'
}
const mockBook_2 = {
  id: '2',
  isbn: '111111111',
  name: 'Book 2',
  author: 'Author 2',
  year: 2024,
  pages: 100,
  comment: 'Comment 2',
  language: 'English',
  genre: 'Fiction',
  user_id: '1'
}

const authHeaders = () => {
  if (!process.env.SECRET) {
    process.env.SECRET = 'testsecret'
  }

  return {
    Authorization: `Bearer ${jwt.sign({ id: '1' }, process.env.SECRET)}`
  }
}

describe('/api/books', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    jest.spyOn(console, 'error').mockImplementation(() => {})
    process.env.SECRET = 'testsecret'
    ;(prisma.user.findUnique as jest.Mock).mockResolvedValue({
      id: '1',
      email: 'matti@test.com',
      name: 'matti',
      session_version: 0
    })
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  describe('GET', () => {
    it('returns books', async () => {
      const mockBooks = [mockBook_1, mockBook_2]

      ;(prisma.book.findMany as jest.Mock).mockResolvedValue(mockBooks)

      const response = await request(app).get('/api/books').set(authHeaders())

      expect(response.status).toBe(200)
      expect(response.body).toEqual(mockBooks.map(({user_id, ...rest}) => rest))
      expect(prisma.book.findMany).toHaveBeenCalledTimes(1)
    })

    it('returns 500 if get fails', async () => {
      ;(prisma.book.findMany as jest.Mock).mockRejectedValue(new Error('Database failed'))

      const response = await request(app).get('/api/books').set(authHeaders())

      expect(response.status).toBe(500)
      expect(response.body).toEqual({error: 'database error'})
    })

    it('returns 401 if user not found', async () => {
      ;(prisma.user.findUnique as jest.Mock).mockResolvedValue(null)
      const response = await request(app).get('/api/books').set(authHeaders())

      expect(response.status).toBe(401)
      expect(response.body).toEqual({error: 'user not found'})
    })
  })

  describe('GET /previousSuggestions', () => {
    it('returns previously suggested books', async () => {
      const mockBooks = [mockBook_1, mockBook_2]
      ;(prisma.book.findMany as jest.Mock).mockResolvedValue(mockBooks)

      const response = await request(app).get('/api/books/previousSuggestions').set(authHeaders())

      expect(response.status).toBe(200)
      expect(response.body).toEqual(mockBooks.map(({user_id, ...rest}) => rest))
      expect(prisma.book.findMany).toHaveBeenCalledTimes(1)
    })

    it('returns 500 if get fails', async () => {
      ;(prisma.book.findMany as jest.Mock).mockRejectedValue(new Error('Database failed'))

      const response = await request(app).get('/api/books/previousSuggestions').set(authHeaders())

      expect(response.status).toBe(500)
      expect(response.body).toEqual({error: 'database error'})
    })

    it('returns 401 if user not found', async () => {
      ;(prisma.user.findUnique as jest.Mock).mockResolvedValue(null)
      const response = await request(app).get('/api/books/previousSuggestions').set(authHeaders())

      expect(response.status).toBe(401)
      expect(response.body).toEqual({error: 'user not found'})
    })
  })

  describe('POST', () => {
    it('creates a book', async () => {
      const newBook = mockBook_1

      ;(prisma.book.create as jest.Mock).mockResolvedValue(newBook)

      const response = await request(app).post('/api/books').set(authHeaders()).send(newBook)

      expect(response.status).toBe(200)
      const {user_id, ...expectedResponse} = newBook
      expect(response.body).toEqual(expectedResponse)
      expect(prisma.book.create).toHaveBeenCalledTimes(1)
      expect(prisma.book.create).toHaveBeenCalledWith({
        data: {
          isbn: '1234567890',
          name: 'Book 1',
          author: 'Author 1',
          year: 2024,
          pages: 100,
          comment: 'Comment 1',
          language: 'English',
          genre: 'Fiction',
          user_id: '1',
          extra_data: {helmet_id: undefined}
        }
      })
    })

    it('returns 500 if post fails', async () => {
      const newBook = {
          isbn: '1234567890',
          name: 'Book 1'
      }
      ;(prisma.book.create as jest.Mock).mockRejectedValue(new Error('Database failed'))

      const response = await request(app).post('/api/books').set(authHeaders()).send(newBook)

      expect(response.status).toBe(500)
      expect(response.body).toEqual({error: 'service error'})
    })

    it('returns 400 if invalid request body', async () => {
      const response = await request(app).post('/api/books').set(authHeaders()).send({})

      expect(response.status).toBe(400)
      expect(response.body).toEqual({error: 'invalid request body'})
    })

    it('returns 401 if user not found', async () => {
      ;(prisma.user.findUnique as jest.Mock).mockResolvedValue(null)
      const response = await request(app).post('/api/books').set(authHeaders()).send({})

      expect(response.status).toBe(401)
      expect(response.body).toEqual({error: 'user not found'})
    })
  })

  describe('POST/:cycle_id', () => {
    const newBook = {
      isbn: '1234567890',
      name: 'Book 1',
      author: 'Author 1',
      year: 2024,
      pages: 100,
      comment: 'Comment 1',
      language: 'English',
      genre: 'Fiction'
    }

    const postBookToCycle = () =>
      request(app).post('/api/books/1').set(authHeaders()).send(newBook)

    it('rejects invalid book data before loading the cycle', async () => {
      const response = await request(app)
        .post('/api/books/1')
        .set(authHeaders())
        .send({ ...newBook, year: '2024' })

      expect(response.status).toBe(400)
      expect(response.body).toEqual({ error: 'invalid request body' })
      expect(prisma.cycle.findUnique).not.toHaveBeenCalled()
      expect(prisma.book.create).not.toHaveBeenCalled()
    })

    it('creates a book and proposes it to the cycle', async () => {
      const createdBook = { id: '1', ...newBook, user_id: '1' }

      ;(prisma.cycle.findUnique as jest.Mock).mockResolvedValue({ id: '1', bookclub_id: '1' })
      ;(prisma.bookClubMembers.findFirst as jest.Mock).mockResolvedValue({ id: '1' })
      ;(prisma.bookClub.findUnique as jest.Mock).mockResolvedValue({ proposalLimit: null })
      ;(prisma.book.create as jest.Mock).mockResolvedValue(createdBook)
      ;(prisma.bookProposed.create as jest.Mock).mockResolvedValue({ id: '1' })

      const response = await postBookToCycle()

      expect(response.status).toBe(200)
      expect(response.body).toMatchObject(newBook)
      expect(response.body).toHaveProperty('id')
      expect(response.body).toHaveProperty('user_id')

      expect(prisma.book.create).toHaveBeenCalledTimes(1)
      expect(prisma.book.create).toHaveBeenCalledWith({
        data: {
          isbn: '1234567890',
          name: 'Book 1',
          author: 'Author 1',
          year: 2024,
          pages: 100,
          comment: 'Comment 1',
          language: 'English',
          genre: 'Fiction',
          user_id: '1',
          extra_data: {helmet_id: undefined}
        }
      })

      expect(prisma.bookProposed.create).toHaveBeenCalledTimes(1)
      expect(prisma.bookProposed.create).toHaveBeenCalledWith({
        data: {
          book_id: '1',
          user_id: '1',
          cycle_id: '1'
        }
      })
    })

    it('persists Helmet metadata for proposed books and returns it on reload', async () => {
      const newBook = {name: 'Book 1', extra_data: {helmet_id: 'helmet.123'}}
      const createdBook = {id: '1', ...newBook, user_id: '1'}
      ;(prisma.book.create as jest.Mock).mockResolvedValue(createdBook)
      ;(prisma.bookProposed.create as jest.Mock).mockResolvedValue({id: '1'})
      ;(prisma.book.findMany as jest.Mock).mockResolvedValue([createdBook])

      const response = await request(app).post('/api/books/1').set(authHeaders()).send(newBook)

      expect(response.status).toBe(200)
      expect(response.body).toEqual(newBook)
      expect(prisma.book.create).toHaveBeenCalledWith({
        data: expect.objectContaining({extra_data: {helmet_id: 'helmet.123'}, user_id: '1'})
      })
      expect(prisma.bookProposed.create).toHaveBeenCalledWith({
        data: {book_id: '1', user_id: '1', cycle_id: '1'}
      })
      const reloaded = await request(app).get('/api/books/previousSuggestions').set(authHeaders())
      expect(reloaded.status).toBe(200)
      expect(reloaded.body[0].extra_data).toEqual({helmet_id: 'helmet.123'})
    })

    it('does not persist an invalid Helmet ID', async () => {
      ;(prisma.book.create as jest.Mock).mockResolvedValue({id: '1', name: 'Book 1', user_id: '1'})
      ;(prisma.bookProposed.create as jest.Mock).mockResolvedValue({id: '1'})

      const response = await request(app).post('/api/books/1').set(authHeaders())
        .send({name: 'Book 1', extra_data: {helmet_id: 'invalid'}})

      expect(response.status).toBe(200)
      expect(response.body.extra_data).toEqual({})
      expect(prisma.book.create).toHaveBeenCalledWith({
        data: expect.objectContaining({extra_data: {helmet_id: undefined}})
      })
    })

    it('rejects invalid book data without creating a proposal', async () => {
      const response = await request(app).post('/api/books/1').set(authHeaders())
        .send({name: 'Book 1', pages: -1})

      expect(response.status).toBe(400)
      expect(response.body).toEqual({error: 'invalid request body'})
      expect(prisma.book.create).not.toHaveBeenCalled()
      expect(prisma.bookProposed.create).not.toHaveBeenCalled()
    })

    it('returns 500 if database fails', async () => {
      ;(prisma.cycle.findUnique as jest.Mock).mockResolvedValue({ id: '1', bookclub_id: '1' })
      ;(prisma.bookClubMembers.findFirst as jest.Mock).mockResolvedValue({ id: '1' })
      ;(prisma.bookClub.findUnique as jest.Mock).mockResolvedValue({ proposalLimit: null })
      ;(prisma.book.create as jest.Mock).mockRejectedValue(new Error('Database failed'))

      const response = await postBookToCycle()

      expect(response.status).toBe(500)
      expect(response.body).toEqual({ error: 'database error' })

      expect(prisma.bookProposed.create).not.toHaveBeenCalled()
    })

    it('returns 500 if bookProposed create fails', async () => {
      const createdBook = { id: '1', ...newBook, user_id: '1' }
      ;(prisma.cycle.findUnique as jest.Mock).mockResolvedValue({ id: '1', bookclub_id: '1' })
      ;(prisma.bookClubMembers.findFirst as jest.Mock).mockResolvedValue({ id: '1' })
      ;(prisma.bookClub.findUnique as jest.Mock).mockResolvedValue({ proposalLimit: null })
      ;(prisma.book.create as jest.Mock).mockResolvedValue(createdBook)
      ;(prisma.bookProposed.create as jest.Mock).mockRejectedValue(new Error('Database failed'))

      const response = await postBookToCycle()

      expect(response.status).toBe(500)
      expect(response.body).toEqual({error: 'database error'})
      expect(prisma.book.create).toHaveBeenCalledTimes(1)
      expect(prisma.bookProposed.create).toHaveBeenCalledTimes(1)
    })

    it('returns 401 if user not found', async () => {
      ;(prisma.user.findUnique as jest.Mock).mockResolvedValue(null)
      const response = await postBookToCycle()

      expect(response.status).toBe(401)
      expect(response.body).toEqual({error: 'user not found'})
    })
  })

  describe('PUT', () => {
    it('removes a book from user', async () => {
      ;(prisma.book.findUnique as jest.Mock).mockResolvedValue(mockBook_1)
      ;(prisma.book.update as jest.Mock).mockResolvedValue({
        ...mockBook_1,
        user_id: null
      })

      const response = await request(app).put('/api/books/1/remove').set(authHeaders())

      expect(response.status).toBe(200)
      expect(response.body).toEqual({ ...mockBook_1, user_id: null })
      expect(prisma.book.update).toHaveBeenCalledTimes(1)
      expect(prisma.book.update).toHaveBeenCalledWith({
        where: { id: '1' },
        data: { user_id: null }
      })
    })

    it('returns 500 if remove fails', async () => {
      ;(prisma.book.findUnique as jest.Mock).mockResolvedValue(mockBook_1)
      ;(prisma.book.update as jest.Mock).mockRejectedValue(new Error('Database failed'))

      const response = await request(app).put('/api/books/1/remove').set(authHeaders())

      expect(response.status).toBe(500)
      expect(response.body).toEqual({error: 'database error'})
    })

    it('returns 404 if book not found', async () => {
      ;(prisma.book.findUnique as jest.Mock).mockResolvedValue(null)

      const response = await request(app).put('/api/books/1/remove').set(authHeaders())

      expect(response.status).toBe(404)
      expect(response.body).toEqual({error: 'book not found'})
    })

    it('returns 403 if not authorized', async () => {
      ;(prisma.book.findUnique as jest.Mock).mockResolvedValue({...mockBook_1, user_id: '2'})

      const response = await request(app).put('/api/books/1/remove').set(authHeaders())

      expect(response.status).toBe(403)
      expect(response.body).toEqual({error: 'not authorized to remove this book'})
    })

    it('returns 401 if user not found', async () => {
      ;(prisma.user.findUnique as jest.Mock).mockResolvedValue(null)
      const response = await request(app).put('/api/books/1/remove').set(authHeaders())

      expect(response.status).toBe(401)
      expect(response.body).toEqual({error: 'user not found'})
    })
  })

  describe('PUT', () => {
    const validUpdateBody = {
      isbn: '1234567890',
      name: 'Book 1',
      author: 'Author 1',
      year: 2024,
      pages: 100,
      comment: 'edited version',
      language: 'English',
      genre: 'Fiction'
    }

    beforeEach(() => {
      ;(getBook as jest.Mock).mockReset()
      ;(updateBook as jest.Mock).mockReset()
    })

    it('edits a book', async () => {
      const updatedBook = {...mockBook_1, ...validUpdateBody, user_id: '1'}
      ;(getBook as jest.Mock).mockResolvedValue(mockBook_1)
      ;(updateBook as jest.Mock).mockResolvedValue(updatedBook)

      const response = await request(app)
          .put('/api/books/1')
          .set(authHeaders())
          .send(validUpdateBody)

      const {user_id, ...safeUpdatedBook} = updatedBook

      expect(response.status).toBe(200)
      expect(response.body).toEqual(safeUpdatedBook)
      expect(getBook).toHaveBeenCalledWith('1')
      expect(updateBook).toHaveBeenCalledWith('1', validUpdateBody)
    })

    it('returns 401 if no user', async () => {
      const response = await request(app)
          .put('/api/books/1')
          .send(validUpdateBody)

      expect(response.status).toBe(401)
    })

    it('returns 400 if invalid request body', async () => {
      const response = await request(app)
          .put('/api/books/1')
          .set(authHeaders())
          .send({year: 'not a number'})

      expect(response.status).toBe(400)
      expect(response.body).toEqual(
          expect.objectContaining({error: expect.any(String)})
      )
    })

    it('returns 404 if book not found', async () => {
      ;(getBook as jest.Mock).mockResolvedValue(null)

      const response = await request(app)
          .put('/api/books/1')
          .set(authHeaders())
          .send(validUpdateBody)

      expect(response.status).toBe(404)
      expect(response.body).toEqual({error: 'book not found'})
    })

    it('returns 403 if not authorized', async () => {
      ;(getBook as jest.Mock).mockResolvedValue({...mockBook_1, user_id: '2'})

      const response = await request(app)
          .put('/api/books/1')
          .set(authHeaders())
          .send(validUpdateBody)

      expect(response.status).toBe(403)
      expect(response.body).toEqual({error: 'not authorized to update this book'})
    })

    it('returns 500 if updateBook returns null', async () => {
      ;(getBook as jest.Mock).mockResolvedValue(mockBook_1)
      ;(updateBook as jest.Mock).mockResolvedValue(null)

      const response = await request(app)
          .put('/api/books/1')
          .set(authHeaders())
          .send(validUpdateBody)

      expect(response.status).toBe(500)
      expect(response.body).toEqual({error: 'failed to update book'})
    })

    it('returns 500 if database error', async () => {
      ;(getBook as jest.Mock).mockRejectedValue(new Error('Database failed'))

      const response = await request(app)
          .put('/api/books/1')
          .set(authHeaders())
          .send(validUpdateBody)

      expect(response.status).toBe(500)
      expect(response.body).toEqual({error: 'database error'})
    })

    it('returns 401 if user not found', async () => {
      ;(prisma.user.findUnique as jest.Mock).mockResolvedValue(null)

      const response = await request(app)
          .put('/api/books/1')
          .set(authHeaders())
          .send(validUpdateBody)

      expect(response.status).toBe(401)
      expect(response.body).toEqual({error: 'user not found'})
    })
  })
})
