import { type Request, type Response } from 'express'

jest.mock('../../db.ts', () => ({
  prisma: {
    bookClubMembers: {
      findFirst: jest.fn()
    }
  }
}))

import { prisma } from '../../db.ts'
import { authorizeBookclub } from '../../middleware/bookclubAuth.ts'

describe('authorizeBookclub', () => {
  const next = jest.fn()
  const status = jest.fn()
  const json = jest.fn()
  const response = { status, json } as unknown as Response
  const user = { id: 'user-1' }

  const makeRequest = (withUser = true) =>
    ({ ...(withUser ? { user } : {}) } as unknown as Request)

  beforeEach(() => {
    jest.clearAllMocks()
    status.mockReturnValue(response)
  })

  it('rejects requests without an authenticated user', async () => {
    await authorizeBookclub(() => 'club-1')(makeRequest(false), response, next)

    expect(status).toHaveBeenCalledWith(401)
    expect(json).toHaveBeenCalledWith({ error: 'User not found' })
    expect(prisma.bookClubMembers.findFirst).not.toHaveBeenCalled()
  })

  it.each([undefined, null, '', []])('rejects a missing bookclub ID (%s)', async (id) => {
    await authorizeBookclub(() => id)(makeRequest(), response, next)

    expect(status).toHaveBeenCalledWith(404)
    expect(json).toHaveBeenCalledWith({ error: 'Bookclub not found' })
    expect(prisma.bookClubMembers.findFirst).not.toHaveBeenCalled()
  })

  it('uses the first ID when the resolver returns multiple IDs', async () => {
    const membership = { user_role: 1 }
    ;(prisma.bookClubMembers.findFirst as jest.Mock).mockResolvedValue(membership)
    const req = makeRequest()

    await authorizeBookclub(() => ['club-1', 'club-2'])(req, response, next)

    expect(prisma.bookClubMembers.findFirst).toHaveBeenCalledWith({
      where: { bookclub_id: 'club-1', user_id: user.id },
      select: { user_role: true }
    })
    expect(req.membership).toEqual(membership)
    expect(next).toHaveBeenCalledTimes(1)
  })

  it('allows a regular member when admin access is not required', async () => {
    ;(prisma.bookClubMembers.findFirst as jest.Mock).mockResolvedValue({ user_role: 1 })

    await authorizeBookclub(async () => 'club-1')(makeRequest(), response, next)

    expect(next).toHaveBeenCalledTimes(1)
    expect(status).not.toHaveBeenCalled()
  })

  it('rejects non-admin members when admin access is required', async () => {
    ;(prisma.bookClubMembers.findFirst as jest.Mock).mockResolvedValue({ user_role: 1 })

    await authorizeBookclub(() => 'club-1', true)(makeRequest(), response, next)

    expect(status).toHaveBeenCalledWith(403)
    expect(json).toHaveBeenCalledWith({ error: 'User is not admin of book club!' })
    expect(next).not.toHaveBeenCalled()
  })

  it('rejects users who are not members', async () => {
    ;(prisma.bookClubMembers.findFirst as jest.Mock).mockResolvedValue(null)

    await authorizeBookclub(() => 'club-1')(makeRequest(), response, next)

    expect(status).toHaveBeenCalledWith(400)
    expect(json).toHaveBeenCalledWith({ error: 'User is not member of book club!' })
    expect(next).not.toHaveBeenCalled()
  })

  it('allows an admin when admin access is required', async () => {
    const membership = { user_role: 0 }
    ;(prisma.bookClubMembers.findFirst as jest.Mock).mockResolvedValue(membership)
    const req = makeRequest()

    await authorizeBookclub(() => 'club-1', true)(req, response, next)

    expect(req.membership).toEqual(membership)
    expect(next).toHaveBeenCalledTimes(1)
  })
})
