import express from 'express'
import request from 'supertest'

jest.mock('../../db.ts', () => ({
  prisma: {
    cycle: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn()
    },
    bookClubMembers: {
      findFirst: jest.fn()
    },
    bookProposed: {
      findMany: jest.fn()
    },
    bookVoted: {
      deleteMany: jest.fn()
    },
    $transaction: jest.fn(),
    user: {
      findUnique: jest.fn()
    }
  }
}))

jest.mock('../../middleware/userExtractor.ts', () => ({
  __esModule: true,
  default: (req: express.Request, _res: express.Response, next: express.NextFunction) => {
    if (req.headers['x-no-user'] !== 'true') {
      req.user = { id: 'user-1' } as NonNullable<typeof req.user>
    }
    next()
  }
}))

jest.mock('../../middleware/bookclubAuth.ts', () => ({
  authorizeBookclub: () =>
    (_req: express.Request, _res: express.Response, next: express.NextFunction) =>
      next()
}))

import cycleRouter from '../../controllers/cycle.ts'

const app = express()
app.use(express.json())
app.use('/cycles', cycleRouter)

describe('cycle controller missing-user guards', () => {
  it('rejects listing cycles when user extraction passed through without a user', async () => {
    const response = await request(app)
      .get('/cycles/club-1')
      .set('x-no-user', 'true')

    expect(response.status).toBe(401)
    expect(response.body).toEqual({ error: 'user not found' })
  })

  it('rejects loading the latest cycle when user extraction passed through without a user', async () => {
    const response = await request(app)
      .get('/cycles/latest/club-1')
      .set('x-no-user', 'true')

    expect(response.status).toBe(401)
    expect(response.body).toEqual({ error: 'user not found' })
  })

  it('rejects cycle creation when user extraction passed through without a user', async () => {
    const response = await request(app)
      .post('/cycles')
      .set('x-no-user', 'true')
      .send({
        bookclub_id: 'club-1',
        proposalEnd: '2026-06-30',
        votingEnd: '2026-07-01'
      })

    expect(response.status).toBe(401)
    expect(response.body).toEqual({ error: 'user not found' })
  })
})
