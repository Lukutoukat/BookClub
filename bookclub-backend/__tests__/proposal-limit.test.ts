/// <reference types="jest" />

import request from 'supertest'

jest.mock('../db.ts', () => ({
  prisma: {
    bookClub: {
      findMany: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn()
    },
    bookClubMembers: {
      create: jest.fn()
    }
  }
}))

jest.mock('../middleware/userExtractor.ts', () => ({
  __esModule: true,
  default: jest.fn()
}))

import { app } from '../index.ts'
import { prisma } from '../db.ts'
import userExtractor from '../middleware/userExtractor.ts'

const mockUser = { id: '1', email: 'matti@test.com', name: 'matti' }
const mockOwnerClub = { id: 'club-1', name: 'Readers', owner_id: '1', proposalLimit: null }

const setUser = (user = mockUser) => {
  ;(userExtractor as jest.Mock).mockImplementation((req: any, _res: any, next: any) => {
    req.user = user
    next()
  })
}

const setNoUser = () => {
  ;(userExtractor as jest.Mock).mockImplementation((_req: any, _res: any, next: any) => next())
}

describe('/api/bookclubs/:id/proposal-limit', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    jest.spyOn(console, 'error').mockImplementation(() => {})
    setUser()
  })

  afterEach(() => jest.restoreAllMocks())

  it('updates the proposal limit for the owner', async () => {
    const updated = { ...mockOwnerClub, proposalLimit: 5 }
    ;(prisma.bookClub.findUnique as jest.Mock).mockResolvedValue(mockOwnerClub)
    ;(prisma.bookClub.update as jest.Mock).mockResolvedValue(updated)

    const response = await request(app)
      .patch('/api/bookclubs/club-1/proposal-limit')
      .send({ proposalLimit: 5 })

    expect(response.status).toBe(200)
    expect(response.body.proposalLimit).toBe(5)
    expect(prisma.bookClub.update).toHaveBeenCalledWith({
      where: { id: 'club-1' },
      data: { proposalLimit: 5 }
    })
  })

  it('allows the owner to clear the limit', async () => {
    ;(prisma.bookClub.findUnique as jest.Mock).mockResolvedValue(mockOwnerClub)
    ;(prisma.bookClub.update as jest.Mock).mockResolvedValue(mockOwnerClub)

    const response = await request(app)
      .patch('/api/bookclubs/club-1/proposal-limit')
      .send({ proposalLimit: null })

    expect(response.status).toBe(200)
    expect(prisma.bookClub.update).toHaveBeenCalledWith({
      where: { id: 'club-1' },
      data: { proposalLimit: null }
    })
  })

  it.each([0, -1, 1.5, '2'])('rejects invalid proposal limit %p', async (proposalLimit) => {
    const response = await request(app)
      .patch('/api/bookclubs/club-1/proposal-limit')
      .send({ proposalLimit })

    expect(response.status).toBe(400)
    expect(prisma.bookClub.update).not.toHaveBeenCalled()
  })

  it('rejects a request without a proposalLimit property', async () => {
    const response = await request(app)
      .patch('/api/bookclubs/club-1/proposal-limit')
      .send({})

    expect(response.status).toBe(400)
    expect(response.body).toEqual({
      error: 'Proposal limit must be a positive whole number or null.'
    })
    expect(prisma.bookClub.findUnique).not.toHaveBeenCalled()
  })

  it('rejects an unsafe integer proposal limit', async () => {
    const response = await request(app)
      .patch('/api/bookclubs/club-1/proposal-limit')
      .send({ proposalLimit: Number.MAX_SAFE_INTEGER + 1 })

    expect(response.status).toBe(400)
    expect(prisma.bookClub.update).not.toHaveBeenCalled()
  })

  it('returns 401 when no user is present', async () => {
    setNoUser()
    const response = await request(app)
      .patch('/api/bookclubs/club-1/proposal-limit')
      .send({ proposalLimit: 2 })

    expect(response.status).toBe(401)
  })

  it('does not allow a non-owner to update the limit', async () => {
    ;(prisma.bookClub.findUnique as jest.Mock).mockResolvedValue({ ...mockOwnerClub, owner_id: 'someone-else' })
    const response = await request(app)
      .patch('/api/bookclubs/club-1/proposal-limit')
      .send({ proposalLimit: 2 })

    expect(response.status).toBe(403)
    expect(prisma.bookClub.update).not.toHaveBeenCalled()
  })

  it('returns 404 if the club does not exist', async () => {
    ;(prisma.bookClub.findUnique as jest.Mock).mockResolvedValue(null)
    const response = await request(app)
      .patch('/api/bookclubs/club-1/proposal-limit')
      .send({ proposalLimit: 2 })

    expect(response.status).toBe(404)
  })

  it('returns 500 if loading the club fails', async () => {
    ;(prisma.bookClub.findUnique as jest.Mock).mockRejectedValue(new Error('Database failed'))

    const response = await request(app)
      .patch('/api/bookclubs/club-1/proposal-limit')
      .send({ proposalLimit: 2 })

    expect(response.status).toBe(500)
    expect(response.body).toEqual({ error: 'database error' })
  })

  it('returns 500 if updating the proposal limit fails', async () => {
    ;(prisma.bookClub.findUnique as jest.Mock).mockResolvedValue(mockOwnerClub)
    ;(prisma.bookClub.update as jest.Mock).mockRejectedValue(new Error('Database failed'))

    const response = await request(app)
      .patch('/api/bookclubs/club-1/proposal-limit')
      .send({ proposalLimit: 2 })

    expect(response.status).toBe(500)
    expect(response.body).toEqual({ error: 'database error' })
  })
})
