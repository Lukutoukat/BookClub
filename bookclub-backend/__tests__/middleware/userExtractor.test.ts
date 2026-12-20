import { type Request, type Response } from 'express'
import jwt from 'jsonwebtoken'

jest.mock('../../db.ts', () => ({
  prisma: {
    user: {
      findUnique: jest.fn()
    }
  }
}))

import { prisma } from '../../db.ts'
import userExtractor from '../../middleware/userExtractor.ts'

describe('userExtractor', () => {
  const next = jest.fn()
  const status = jest.fn()
  const json = jest.fn()
  const response = { status, json } as unknown as Response
  const user = { id: 'user-1', email: 'reader@example.com', session_version: 0 }

  const makeRequest = (token?: string) =>
    ({ token } as unknown as Request)

  beforeEach(() => {
    jest.clearAllMocks()
    process.env.SECRET = 'test-secret'
    status.mockReturnValue(response)
    ;(prisma.user.findUnique as jest.Mock).mockResolvedValue(user)
    jest.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    jest.restoreAllMocks()
    process.env.SECRET = 'test-secret'
  })

  it('returns a server error when the secret is not configured', async () => {
    delete process.env.SECRET

    await userExtractor(makeRequest('token'), response, next)

    expect(status).toHaveBeenCalledWith(500)
    expect(json).toHaveBeenCalledWith({ error: 'server configuration error' })
    expect(next).not.toHaveBeenCalled()
  })

  it('rejects a request without a token', async () => {
    await userExtractor(makeRequest(), response, next)

    expect(status).toHaveBeenCalledWith(401)
    expect(json).toHaveBeenCalledWith({ error: 'token missing' })
    expect(prisma.user.findUnique).not.toHaveBeenCalled()
  })

  it.each([
    ['a signed payload without an ID', jwt.sign({ role: 'member' }, 'test-secret')],
    ['a signed payload with a non-string ID', jwt.sign({ id: 1 }, 'test-secret')]
  ])('rejects %s', async (_description, token) => {
    await userExtractor(makeRequest(token), response, next)

    expect(status).toHaveBeenCalledWith(401)
    expect(json).toHaveBeenCalledWith({ error: 'invalid token' })
    expect(prisma.user.findUnique).not.toHaveBeenCalled()
  })

  it('rejects a token for a user that no longer exists', async () => {
    ;(prisma.user.findUnique as jest.Mock).mockResolvedValue(null)
    const token = jwt.sign({ id: 'missing-user' }, 'test-secret')

    await userExtractor(makeRequest(token), response, next)

    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { id: 'missing-user' }
    })
    expect(status).toHaveBeenCalledWith(401)
    expect(json).toHaveBeenCalledWith({ error: 'user not found' })
  })

  it('sets the authenticated user and continues', async () => {
    const req = makeRequest(jwt.sign({ id: user.id }, 'test-secret'))

    await userExtractor(req, response, next)

    expect(req.user).toEqual(user)
    expect(next).toHaveBeenCalledTimes(1)
  })

  it('rejects legacy and older session tokens after a password change', async () => {
    ;(prisma.user.findUnique as jest.Mock).mockResolvedValue({ ...user, session_version: 1 })

    for (const payload of [{ id: user.id }, { id: user.id, sessionVersion: 0 }]) {
      await userExtractor(makeRequest(jwt.sign(payload, 'test-secret')), response, next)
      expect(status).toHaveBeenLastCalledWith(401)
      expect(json).toHaveBeenLastCalledWith({ error: 'invalid token' })
    }
    expect(next).not.toHaveBeenCalled()
  })

  it('accepts a token with the current session version', async () => {
    ;(prisma.user.findUnique as jest.Mock).mockResolvedValue({ ...user, session_version: 1 })
    const req = makeRequest(jwt.sign({ id: user.id, sessionVersion: 1 }, 'test-secret'))

    await userExtractor(req, response, next)

    expect(next).toHaveBeenCalledTimes(1)
  })

  it('distinguishes expired tokens from other invalid tokens', async () => {
    const expiredToken = jwt.sign({ id: user.id }, 'test-secret', { expiresIn: -1 })

    await userExtractor(makeRequest(expiredToken), response, next)

    expect(status).toHaveBeenCalledWith(401)
    expect(json).toHaveBeenCalledWith({ error: 'token expired' })

    jest.clearAllMocks()
    status.mockReturnValue(response)

    await userExtractor(makeRequest('malformed-token'), response, next)

    expect(status).toHaveBeenCalledWith(401)
    expect(json).toHaveBeenCalledWith({ error: 'invalid token' })
  })
})
