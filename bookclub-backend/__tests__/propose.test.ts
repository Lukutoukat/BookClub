/// <reference types="jest" />

import request from 'supertest'
import jwt from 'jsonwebtoken'

jest.mock('../db.ts', () => ({
  prisma: {
    user: {
      findUnique: jest.fn()
    },
    bookClubMembers: {
      findFirst: jest.fn()
    },
    cycle: {
      findFirst: jest.fn(),
      findUnique: jest.fn()
    },
    book: {
      findUnique: jest.fn()
    },
    bookClub: {
      findUnique: jest.fn()
    },
    bookProposed: {
      findFirst: jest.fn(),
      create: jest.fn(),
      findMany: jest.fn(),
      deleteMany: jest.fn(),
      count: jest.fn()
    }
  }
}))

import { app } from '../index.ts'
import { prisma } from '../db.ts'

const authHeaders = () => {
  if (!process.env.SECRET) {
    process.env.SECRET = 'testsecret'
  }

  return {
    Authorization: `Bearer ${jwt.sign({ id: '1' }, process.env.SECRET)}`
  }
}

describe('/api/propose', () => {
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
    ;(prisma.bookClub.findUnique as jest.Mock).mockResolvedValue({ proposalLimit: null })
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  const mockProposal = {
    bookclub_id: '1',
    book_id: '1'
  }

  describe('POST', () => {
    it.each([
      {},
      { book_id: '1' },
      { bookclub_id: '1' },
      { bookclub_id: '', book_id: '1' },
      { bookclub_id: '1', book_id: 1 }
    ])('rejects an invalid proposal body: %p', async (body) => {
      const response = await request(app)
        .post('/api/propose')
        .set(authHeaders())
        .send(body)

      expect(response.status).toBe(400)
      expect(response.body).toEqual({
        error: 'bookclub_id and book_id are required in the body'
      })
      expect(prisma.cycle.findFirst).not.toHaveBeenCalled()
      expect(prisma.bookProposed.create).not.toHaveBeenCalled()
    })

    it('returns proposed books', async () => {
      ;(prisma.cycle.findFirst as jest.Mock).mockResolvedValue({
        id: '1',
        bookclub_id: '1',
        createdAt: new Date(),
        proposalEnd: new Date(Date.now() + 60_000),
        votingEnd: new Date(Date.now() + 120_000)
      })
      ;(prisma.book.findUnique as jest.Mock).mockResolvedValue({ id: '1' })
      ;(prisma.bookClubMembers.findFirst as jest.Mock).mockResolvedValue({ id: '1' })
      ;(prisma.bookProposed.findFirst as jest.Mock).mockResolvedValue(null)
      ;(prisma.bookProposed.create as jest.Mock).mockResolvedValue({ id: '1' })

      const response = await request(app)
        .post('/api/propose')
        .set(authHeaders())
        .send(mockProposal)

      expect(prisma.cycle.findFirst).toHaveBeenCalledTimes(1)
      expect(prisma.book.findUnique).toHaveBeenCalledTimes(1)
      expect(prisma.bookClubMembers.findFirst).toHaveBeenCalledTimes(1)
      expect(prisma.bookProposed.findFirst).toHaveBeenCalledTimes(1)
      expect(prisma.bookProposed.create).toHaveBeenCalledTimes(1)
      expect(response.status).toBe(200)
      expect(response.body).toEqual(mockProposal)
    })

    it('continues when the proposal count is below the configured limit', async () => {
      ;(prisma.cycle.findFirst as jest.Mock).mockResolvedValue({
        id: '1',
        bookclub_id: '1',
        createdAt: new Date(),
        proposalEnd: new Date(Date.now() + 60_000),
        votingEnd: new Date(Date.now() + 120_000)
      })
      ;(prisma.book.findUnique as jest.Mock).mockResolvedValue({ id: '1' })
      ;(prisma.bookClubMembers.findFirst as jest.Mock).mockResolvedValue({ id: '1' })
      ;(prisma.bookProposed.findFirst as jest.Mock).mockResolvedValue(null)
      ;(prisma.bookClub.findUnique as jest.Mock).mockResolvedValue({ proposalLimit: 2 })
      ;(prisma.bookProposed.count as jest.Mock).mockResolvedValue(1)
      ;(prisma.bookProposed.create as jest.Mock).mockResolvedValue({ id: 'proposal-1' })

      const response = await request(app)
        .post('/api/propose')
        .set(authHeaders())
        .send(mockProposal)

      expect(response.status).toBe(200)
      expect(prisma.bookProposed.count).toHaveBeenCalledWith({ where: { cycle_id: '1' } })
      expect(prisma.bookProposed.create).toHaveBeenCalledWith({
        data: { cycle_id: '1', book_id: '1', user_id: '1' }
      })
    })

    it('returns 400 if the proposal limit has been reached', async () => {
      ;(prisma.cycle.findFirst as jest.Mock).mockResolvedValue({
        id: '1',
        bookclub_id: '1',
        createdAt: new Date(),
        proposalEnd: new Date(Date.now() + 60_000),
        votingEnd: new Date(Date.now() + 120_000)
      })
      ;(prisma.book.findUnique as jest.Mock).mockResolvedValue({ id: '1' })
      ;(prisma.bookClubMembers.findFirst as jest.Mock).mockResolvedValue({ id: '1' })
      ;(prisma.bookProposed.findFirst as jest.Mock).mockResolvedValue(null)
      ;(prisma.bookClub.findUnique as jest.Mock).mockResolvedValue({ proposalLimit: 1 })
      ;(prisma.bookProposed.count as jest.Mock).mockResolvedValue(1)

      const response = await request(app)
        .post('/api/propose')
        .set(authHeaders())
        .send(mockProposal)

      expect(response.status).toBe(400)
      expect(response.body).toEqual({
        error: 'This book club has reached its proposal limit.'
      })
      expect(prisma.bookProposed.create).not.toHaveBeenCalled()
    })

    it('returns 500 if database fails', async () => {
      ;(prisma.cycle.findFirst as jest.Mock).mockRejectedValue(
        new Error('Database failed')
      )

      const response = await request(app)
        .post('/api/propose')
        .set(authHeaders())
        .send(mockProposal)

      expect(response.status).toBe(500)
      expect(response.body).toEqual({ error: 'database error' })
    })

    it('returns 400 if no active cycle', async () => {
      ;(prisma.cycle.findFirst as jest.Mock).mockResolvedValue(null)

      const response = await request(app)
        .post('/api/propose')
        .set(authHeaders())
        .send(mockProposal)

      expect(response.status).toBe(400)
      expect(response.body).toEqual({
        error: 'No active cycle for the book club!'
      })
    })

    it('rejects proposals outside the proposal phase', async () => {
      ;(prisma.cycle.findFirst as jest.Mock).mockResolvedValue({
        id: '1',
        bookclub_id: '1',
        proposalEnd: new Date(Date.now() - 60_000),
        votingEnd: new Date(Date.now() + 60_000)
      })

      const response = await request(app)
        .post('/api/propose')
        .set(authHeaders())
        .send(mockProposal)

      expect(response.status).toBe(409)
      expect(response.body).toEqual({
        error: 'Books can only be proposed during the proposal phase!'
      })
      expect(prisma.bookProposed.create).not.toHaveBeenCalled()
    })

    it('returns 400 if book does not exist', async () => {
      ;(prisma.cycle.findFirst as jest.Mock).mockResolvedValue({
        id: '1',
        proposalEnd: new Date(Date.now() + 60_000),
        votingEnd: new Date(Date.now() + 120_000)
      })
      ;(prisma.book.findUnique as jest.Mock).mockResolvedValue(null)

      const response = await request(app)
        .post('/api/propose')
        .set(authHeaders())
        .send(mockProposal)

      expect(response.status).toBe(400)
      expect(response.body).toEqual({ error: 'Book does not exist!' })
    })

    it('returns 400 if user is not a member of bookclub', async () => {
      ;(prisma.cycle.findFirst as jest.Mock).mockResolvedValue({
        id: '1',
        proposalEnd: new Date(Date.now() + 60_000),
        votingEnd: new Date(Date.now() + 120_000)
      })
      ;(prisma.book.findUnique as jest.Mock).mockResolvedValue({ id: '1' })
      ;(prisma.bookClubMembers.findFirst as jest.Mock).mockResolvedValue(null)

      const response = await request(app)
        .post('/api/propose')
        .set(authHeaders())
        .send(mockProposal)

      expect(response.status).toBe(400)
      expect(response.body).toEqual({
        error: 'User is not member of book club!'
      })
    })

    it('returns 400 if book is already proposed for the cycle', async () => {
      ;(prisma.cycle.findFirst as jest.Mock).mockResolvedValue({
        id: '1',
        proposalEnd: new Date(Date.now() + 60_000),
        votingEnd: new Date(Date.now() + 120_000)
      })
      ;(prisma.book.findUnique as jest.Mock).mockResolvedValue({ id: '1' })
      ;(prisma.bookClubMembers.findFirst as jest.Mock).mockResolvedValue({ id: '1' })
      ;(prisma.bookProposed.findFirst as jest.Mock).mockResolvedValue({ id: '1' })

      const response = await request(app)
        .post('/api/propose')
        .set(authHeaders())
        .send(mockProposal)

      expect(response.status).toBe(400)
      expect(response.body).toEqual({
        error: 'Book already proposed for this cycle!'
      })
    })
  })

  describe('GET', () => {
    it('filters current cycles books', async () => {
      const mockProposalList = [
        {
          id: 'proposal-1',
          cycle_id: '1',
          book_id: '1',
          Book: {
            id: 'book-1',
            user_id: 'user-1',
            name: 'Dune',
            author: 'Frank Herbert'
          }
        }
      ]

      ;(prisma.bookProposed.findMany as jest.Mock).mockResolvedValue(mockProposalList)

      const response = await request(app)
        .get('/api/propose/1')
        .set(authHeaders())

      expect(response.status).toBe(200)
      expect(response.body).toEqual([
        {
          id: 'book-1',
          name: 'Dune',
          author: 'Frank Herbert',
          proposal_id: 'proposal-1',
          owned_by_user: false
        }
      ])
      expect(response.body[0]).not.toHaveProperty('user_id')
    })

    it('returns 500 if error in filtering books', async () => {
      ;(prisma.bookProposed.findMany as jest.Mock).mockRejectedValue(
        new Error('Database failed')
      )

      const response = await request(app)
        .get('/api/propose/1')
        .set(authHeaders())

      expect(response.status).toBe(500)
      expect(response.body).toEqual({ error: 'database error' })
    })
  })

  describe('DELETE', () => {
    it('deletes a proposed book', async () => {
      ;(prisma.cycle.findUnique as jest.Mock).mockResolvedValue({
        proposalEnd: new Date(Date.now() + 60_000),
        votingEnd: new Date(Date.now() + 120_000)
      })
      ;(prisma.bookProposed.findFirst as jest.Mock).mockResolvedValue({
        id: '1',
        user_id: '1'
      })
      ;(prisma.bookProposed.deleteMany as jest.Mock).mockResolvedValue({
        message: 'Proposed book removed successfully'
      })

      const response = await request(app)
        .delete('/api/propose/1/1')
        .set(authHeaders())

      expect(response.status).toBe(200)
      expect(response.body).toEqual({
        message: 'Proposed book removed successfully'
      })
      expect(prisma.bookProposed.deleteMany).toHaveBeenCalledTimes(1)
      expect(prisma.bookProposed.deleteMany).toHaveBeenCalledWith({
        where: {
          book_id: '1',
          cycle_id: '1',
          user_id: '1'
        }
      })
    })

    it('returns 403 if user is not authorized to delete the proposal', async () => {
      ;(prisma.cycle.findUnique as jest.Mock).mockResolvedValue({
        proposalEnd: new Date(Date.now() + 60_000),
        votingEnd: new Date(Date.now() + 120_000)
      })
      ;(prisma.bookProposed.findFirst as jest.Mock).mockResolvedValue(null)

      const response = await request(app)
        .delete('/api/propose/1/1')
        .set(authHeaders())

      expect(response.status).toBe(403)
      expect(response.body).toEqual({
        error: 'not authorized to delete this proposal'
      })
      expect(prisma.bookProposed.findFirst).toHaveBeenCalledTimes(1)
      expect(prisma.bookProposed.deleteMany).not.toHaveBeenCalled()
    })

    it('rejects deletion outside the proposal phase', async () => {
      ;(prisma.cycle.findUnique as jest.Mock).mockResolvedValue({
        proposalEnd: new Date(Date.now() - 60_000),
        votingEnd: new Date(Date.now() + 60_000)
      })

      const response = await request(app)
        .delete('/api/propose/1/1')
        .set(authHeaders())

      expect(response.status).toBe(409)
      expect(response.body).toEqual({
        error: 'Proposals can only be changed during the proposal phase!'
      })
      expect(prisma.bookProposed.findFirst).not.toHaveBeenCalled()
      expect(prisma.bookProposed.deleteMany).not.toHaveBeenCalled()
    })

    it('returns 404 if cycle does not exist', async () => {
      ;(prisma.cycle.findUnique as jest.Mock).mockResolvedValue(null)

      const response = await request(app)
        .delete('/api/propose/1/1')
        .set(authHeaders())

      expect(response.status).toBe(404)
      expect(response.body).toEqual({ error: 'Cycle not found' })
    })

    it('returns 500 if deletion fails', async () => {
      ;(prisma.cycle.findUnique as jest.Mock).mockResolvedValue({
        proposalEnd: new Date(Date.now() + 60_000),
        votingEnd: new Date(Date.now() + 120_000)
      })
      ;(prisma.bookProposed.findFirst as jest.Mock).mockResolvedValue({
        id: '1',
        user_id: '1'
      })
      ;(prisma.bookProposed.deleteMany as jest.Mock).mockRejectedValue(
        new Error('Database failed')
      )

      const response = await request(app)
        .delete('/api/propose/1/1')
        .set(authHeaders())

      expect(response.status).toBe(500)
      expect(response.body).toEqual({ error: 'database error' })
    })
  })
})
