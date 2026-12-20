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

jest.mock('../services/clubService.ts', () => ({
  getClub: jest.fn(),
  isClubAdmin: jest.fn(),
  refreshClubInviteCode: jest.fn(),
  generateInviteCode: jest.fn(() => 'ABCDE')
}))

import { app } from '../index.ts'
import { prisma } from '../db.ts'
import userExtractor from '../middleware/userExtractor.ts'
import {getClub, isClubAdmin, refreshClubInviteCode} from "../services/clubService.ts";

const mockBookClubOwner = {
  id: '1',
  name: 'Read it and weep',
  invite_code: 'ABCDE',
  owner_id: '1'
}

const mockBookClubOther = {
  id: '2',
  name: 'Bookclub 2',
  invite_code: 'FGHIJ',
  owner_id: '2'
}

const mockProposalLimitClub = {
  id: 'club-1',
  name: 'Readers',
  owner_id: 'owner-1',
  proposalLimit: null
}

const mockUser = {
  id: '1',
  email: 'matti@test.com',
  name: 'matti'
}

const setUser = (user = mockUser) => {
  ;(userExtractor as jest.Mock).mockImplementation((req: any, _res: any, next: any) => {
    req.user = user
    next()
  })
}

const setNoUser = () => {
  ;(userExtractor as jest.Mock).mockImplementation((_req: any, _res: any, next: any) => {
    next()
  })
}

describe('/api/bookclubs', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    jest.spyOn(console, 'error').mockImplementation(() => {})
    setUser()
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  describe('GET /', () => {
    it('returns full info for admin clubs and stripped info for non-admin clubs', async () => {
      ;(prisma.bookClub.findMany as jest.Mock).mockResolvedValue([
        {...mockBookClubOwner, BookClubMembers: [{ user_role: 0}]},
        {...mockBookClubOther, BookClubMembers: [{ user_role: 1}]},
      ])

      const response = await request(app).get('/api/bookclubs')

      expect(response.status).toBe(200)
      expect(response.body).toEqual([
        {
          id: '1',
          name: 'Read it and weep',
          invite_code: 'ABCDE',
          owner_id: '1'
        },
        {
          id: '2',
          name: 'Bookclub 2'
        }
      ])
      expect(prisma.bookClub.findMany).toHaveBeenCalledTimes(1)
    })

    it('returns 500 if get fails', async () => {
      ;(prisma.bookClub.findMany as jest.Mock).mockRejectedValue(new Error('Database failed'))

      const response = await request(app).get('/api/bookclubs')

      expect(response.status).toBe(500)
      expect(response.body).toEqual({ error: 'database error' })
    })

    it('returns 401 if user is missing', async () => {
      setNoUser()

      const response = await request(app).get('/api/bookclubs')

      expect(response.status).toBe(401)
      expect(response.body).toEqual({ error: 'Missing user' })
    })
  })

  describe('GET /:id', () => {
    it('returns full info for owner', async () => {
      ;(prisma.bookClub.findUnique as jest.Mock).mockResolvedValue(mockBookClubOwner)

      const response = await request(app).get('/api/bookclubs/1')

      expect(response.status).toBe(200)
      expect(response.body).toEqual({
        id: '1',
        name: 'Read it and weep',
        invite_code: 'ABCDE',
        owner_id: '1'
      })
    })

    it('returns stripped info for member', async () => {
      ;(prisma.bookClub.findUnique as jest.Mock).mockResolvedValue(mockBookClubOther)

      const response = await request(app).get('/api/bookclubs/2')

      expect(response.status).toBe(200)
      expect(response.body).toEqual({
        id: '2',
        name: 'Bookclub 2'
      })
    })

    it('returns 404 if club not found or no access', async () => {
      ;(prisma.bookClub.findUnique as jest.Mock).mockResolvedValue(null)

      const response = await request(app).get('/api/bookclubs/1')

      expect(response.status).toBe(404)
      expect(response.body).toEqual({
        error: 'Club not found or no permission to access that club'
      })
    })

    it('returns 500 if get fails', async () => {
      ;(prisma.bookClub.findUnique as jest.Mock).mockRejectedValue(new Error('Database failed'))

      const response = await request(app).get('/api/bookclubs/1')

      expect(response.status).toBe(500)
      expect(response.body).toEqual({ error: 'database error' })
    })

    it('returns 401 if user is missing', async () => {
      setNoUser()

      const response = await request(app).get('/api/bookclubs/1')

      expect(response.status).toBe(401)
      expect(response.body).toEqual({ error: 'Missing user' })
    })
  })

  describe('PATCH /:id/proposal-limit', () => {
    it('updates the proposal limit for a club admin', async () => {
      const updated = { ...mockProposalLimitClub, proposalLimit: 5 }
      ;(prisma.bookClub.findUnique as jest.Mock).mockResolvedValue(mockProposalLimitClub)
      ;(isClubAdmin as jest.Mock).mockResolvedValue(true)
      ;(prisma.bookClub.update as jest.Mock).mockResolvedValue(updated)

      const response = await request(app)
        .patch('/api/bookclubs/club-1/proposal-limit')
        .send({ proposalLimit: 5 })

      expect(response.status).toBe(200)
      expect(response.body.proposalLimit).toBe(5)
      expect(isClubAdmin).toHaveBeenCalledWith('1', 'club-1')
      expect(prisma.bookClub.update).toHaveBeenCalledWith({
        where: { id: 'club-1' },
        data: { proposalLimit: 5 }
      })
    })

    it('allows an admin who is not the club owner to update the limit', async () => {
      ;(prisma.bookClub.findUnique as jest.Mock).mockResolvedValue(mockProposalLimitClub)
      ;(isClubAdmin as jest.Mock).mockResolvedValue(true)
      ;(prisma.bookClub.update as jest.Mock).mockResolvedValue(mockProposalLimitClub)

      const response = await request(app)
        .patch('/api/bookclubs/club-1/proposal-limit')
        .send({ proposalLimit: 2 })

      expect(response.status).toBe(200)
      expect(prisma.bookClub.update).toHaveBeenCalled()
    })

    it('allows an admin to clear the limit', async () => {
      ;(prisma.bookClub.findUnique as jest.Mock).mockResolvedValue(mockProposalLimitClub)
      ;(isClubAdmin as jest.Mock).mockResolvedValue(true)
      ;(prisma.bookClub.update as jest.Mock).mockResolvedValue(mockProposalLimitClub)

      const response = await request(app)
        .patch('/api/bookclubs/club-1/proposal-limit')
        .send({ proposalLimit: null })

      expect(response.status).toBe(200)
      expect(prisma.bookClub.update).toHaveBeenCalledWith({
        where: { id: 'club-1' },
        data: { proposalLimit: null }
      })
    })

    it.each([0, -1, 1.5, '2', Number.MAX_SAFE_INTEGER + 1, 2_147_483_648])(
      'rejects invalid proposal limit %p',
      async (proposalLimit) => {
        const response = await request(app)
          .patch('/api/bookclubs/club-1/proposal-limit')
          .send({ proposalLimit })

        expect(response.status).toBe(400)
        expect(prisma.bookClub.findUnique).not.toHaveBeenCalled()
        expect(prisma.bookClub.update).not.toHaveBeenCalled()
      }
    )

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

    it('returns 401 if user is missing', async () => {
      setNoUser()

      const response = await request(app)
        .patch('/api/bookclubs/club-1/proposal-limit')
        .send({ proposalLimit: 2 })

      expect(response.status).toBe(401)
    })

    it('returns 403 if user is not a club admin', async () => {
      ;(prisma.bookClub.findUnique as jest.Mock).mockResolvedValue(mockProposalLimitClub)
      ;(isClubAdmin as jest.Mock).mockResolvedValue(false)

      const response = await request(app)
        .patch('/api/bookclubs/club-1/proposal-limit')
        .send({ proposalLimit: 2 })

      expect(response.status).toBe(403)
      expect(response.body).toEqual({
        error: 'Must be an admin of the club to change the proposal limit'
      })
      expect(prisma.bookClub.update).not.toHaveBeenCalled()
    })

    it('returns 404 if the club does not exist', async () => {
      ;(prisma.bookClub.findUnique as jest.Mock).mockResolvedValue(null)

      const response = await request(app)
        .patch('/api/bookclubs/club-1/proposal-limit')
        .send({ proposalLimit: 2 })

      expect(response.status).toBe(404)
      expect(isClubAdmin).not.toHaveBeenCalled()
    })

    it('returns 500 if loading the club fails', async () => {
      ;(prisma.bookClub.findUnique as jest.Mock).mockRejectedValue(new Error('Database failed'))

      const response = await request(app)
        .patch('/api/bookclubs/club-1/proposal-limit')
        .send({ proposalLimit: 2 })

      expect(response.status).toBe(500)
      expect(response.body).toEqual({ error: 'database error' })
    })

    it('returns 500 if checking admin access fails', async () => {
      ;(prisma.bookClub.findUnique as jest.Mock).mockResolvedValue(mockProposalLimitClub)
      ;(isClubAdmin as jest.Mock).mockRejectedValue(new Error('Database failed'))

      const response = await request(app)
        .patch('/api/bookclubs/club-1/proposal-limit')
        .send({ proposalLimit: 2 })

      expect(response.status).toBe(500)
    })

    it('returns 500 if updating the proposal limit fails', async () => {
      ;(prisma.bookClub.findUnique as jest.Mock).mockResolvedValue(mockProposalLimitClub)
      ;(isClubAdmin as jest.Mock).mockResolvedValue(true)
      ;(prisma.bookClub.update as jest.Mock).mockRejectedValue(new Error('Database failed'))

      const response = await request(app)
        .patch('/api/bookclubs/club-1/proposal-limit')
        .send({ proposalLimit: 2 })

      expect(response.status).toBe(500)
      expect(response.body).toEqual({ error: 'database error' })
    })
  })

  describe('POST /', () => {
    it('creates a book club and adds owner as member', async () => {
      ;(prisma.bookClub.create as jest.Mock).mockResolvedValue(mockBookClubOwner)
      ;(prisma.bookClubMembers.create as jest.Mock).mockResolvedValue({})

      const response = await request(app).post('/api/bookclubs').send({ name: 'Read it and weep' })

      expect(response.status).toBe(200)
      expect(response.body).toEqual({
        id: '1',
        name: 'Read it and weep',
        invite_code: 'ABCDE',
        owner_id: '1'
      })
      expect(prisma.bookClub.create).toHaveBeenCalledWith({
        data: {
          name: 'Read it and weep',
          status: undefined,
          owner_id: '1',
          invite_code: expect.any(String)
        }
      })
      expect(prisma.bookClubMembers.create).toHaveBeenCalledWith({
        data: {
          user_id: '1',
          user_role: 0,
          bookclub_id: '1'
        }
      })
    })

    it('returns 500 if adding member fails', async () => {
      ;(prisma.bookClub.create as jest.Mock).mockResolvedValue(mockBookClubOwner)
      ;(prisma.bookClubMembers.create as jest.Mock).mockResolvedValue(null)

      const response = await request(app).post('/api/bookclubs').send({ name: 'Read it and weep' })

      expect(response.status).toBe(500)
      expect(response.body).toEqual({ error: 'database error adding member' })
    })

    it('returns 500 if create fails', async () => {
      ;(prisma.bookClub.create as jest.Mock).mockRejectedValue(new Error('Database failed'))

      const response = await request(app).post('/api/bookclubs').send({ name: 'Wrong bookclub' })

      expect(response.status).toBe(500)
      expect(response.body).toEqual({ error: 'database error' })
    })

    it('returns 401 if user is missing', async () => {
      setNoUser()

      const response = await request(app).post('/api/bookclubs').send({ name: 'X' })

      expect(response.status).toBe(401)
      expect(response.body).toEqual({ error: 'user not found' })
    })
  })

  describe('POST /:id/refresh-code', () => {
    beforeEach(() => {
      ;(getClub as jest.Mock).mockResolvedValue(mockBookClubOwner)
      ;(isClubAdmin as jest.Mock).mockResolvedValue(true)
      ;(refreshClubInviteCode as jest.Mock).mockResolvedValue({ newCode: 'NEWCODE'})
    })

    it('refreshes the invite code for a club admin', async () => {
      const response = await request(app).post('/api/bookclubs/1/refresh-code')

      expect(response.status).toBe(200)
      expect(response.body).toEqual({newCode: 'NEWCODE'})

      expect(getClub).toHaveBeenCalledWith('1')
      expect(isClubAdmin).toHaveBeenCalledWith('1', '1')
      expect(refreshClubInviteCode).toHaveBeenCalledWith('1')
    })

    it('returns 404 if club does not exist', async () => {
      ;(getClub as jest.Mock).mockResolvedValue(null)

      const response = await request(app).post('/api/bookclubs/1/refresh-code')

      expect(response.status).toBe(404)
      expect(response.body).toEqual({error: 'Club not found'})
      expect(isClubAdmin).not.toHaveBeenCalled()
      expect(refreshClubInviteCode).not.toHaveBeenCalled()
    })

    it('returns 403 if user is not a club admin', async () => {
      ;(isClubAdmin as jest.Mock).mockResolvedValue(false)

      const response = await request(app).post('/api/bookclubs/1/refresh-code')

      expect(response.status).toBe(403)
      expect(response.body).toEqual({error: 'Permission denied'})
      expect(refreshClubInviteCode).not.toHaveBeenCalled()
    })

    it('returns 500 if refreshing the invite code fails', async () => {
      ;(refreshClubInviteCode as jest.Mock).mockRejectedValue(
          new Error('Database failed')
      )

      const response = await request(app).post('/api/bookclubs/1/refresh-code')

      expect(response.status).toBe(500)
      expect(response.body).toEqual({
        error: 'Database error while refreshing code'
      })
    })

    it('returns 401 if user is missing', async () => {
      setNoUser()

      const response = await request(app).post('/api/bookclubs/1/refresh-code')

      expect(response.status).toBe(401)
      expect(response.body).toEqual({error: 'Missing user'})
      expect(getClub).not.toHaveBeenCalled()
      expect(isClubAdmin).not.toHaveBeenCalled()
      expect(refreshClubInviteCode).not.toHaveBeenCalled()
    })
  })

  describe('DELETE /:id', () => {
    it('deletes a bookclub owned by user', async () => {
      ;(prisma.bookClub.findUnique as jest.Mock).mockResolvedValue(mockBookClubOwner)
      ;(prisma.bookClub.delete as jest.Mock).mockResolvedValue({})

      const response = await request(app).delete('/api/bookclubs/1')

      expect(response.status).toBe(204)
      expect(prisma.bookClub.delete).toHaveBeenCalledWith({
        where: { id: '1' }
      })
    })

    it('returns 404 if club does not exist', async () => {
      ;(prisma.bookClub.findUnique as jest.Mock).mockResolvedValue(null)

      const response = await request(app).delete('/api/bookclubs/1')

      expect(response.status).toBe(404)
      expect(response.body).toEqual({ error: 'Unknown club' })
    })

    it('returns 403 if user is not owner', async () => {
      ;(prisma.bookClub.findUnique as jest.Mock).mockResolvedValue(mockBookClubOther)

      const response = await request(app).delete('/api/bookclubs/2')

      expect(response.status).toBe(403)
      expect(response.body).toEqual({
        error: 'Must be owner of the club to delete'
      })
    })

    it('returns 500 if delete fails', async () => {
      ;(prisma.bookClub.findUnique as jest.Mock).mockResolvedValue(mockBookClubOwner)
      ;(prisma.bookClub.delete as jest.Mock).mockRejectedValue(new Error('Database failed'))

      const response = await request(app).delete('/api/bookclubs/1')

      expect(response.status).toBe(500)
      expect(response.body).toEqual({
        error: 'database error in deleting bookclub'
      })
    })

    it('returns 401 if user is missing', async () => {
      setNoUser()

      const response = await request(app).delete('/api/bookclubs/1')

      expect(response.status).toBe(401)
      expect(response.body).toEqual({ error: 'Missing user' })
    })
  })
})
