import express, { type Request, type Response } from 'express'
import { prisma } from '../db.ts'
import userExtractor from '../middleware/userExtractor.ts'
import { parseCycleDate } from '../utils/cyclePhase.ts'
import {
  parseNewCycle,
  createCycle,
  getCyclesByBookclub,
  getLatestCycleByBookclub,
  updateCycle
} from '../services/cycleService.ts'
import { authorizeBookclub } from '../middleware/bookclubAuth.ts'

const cycleRouter = express.Router()

interface CycleRequest {
  id?: string
  bookclub_id?: string
  proposalEnd?: Date | string
  votingEnd?: Date | string
  votingSystem?: 'three-level' | 'binary'
}

const validVotingSystem = (value: string): boolean =>
  value === 'three-level' || value === 'binary'

const requestedBookclubId = (req: Request): string | null => {
  const body: unknown = req.body
  if (typeof body !== 'object' || body === null || !('bookclub_id' in body)) {
    return null
  }

  const bookclubId: unknown = body.bookclub_id
  return typeof bookclubId === 'string' ? bookclubId : null
}

cycleRouter.get('/:bookclub_id', userExtractor, authorizeBookclub((req) => req.params.bookclub_id), async (req: Request<{ bookclub_id: string }>, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'user not found' })
  }
  const { bookclub_id } = req.params
  try {
    const result = await getCyclesByBookclub(bookclub_id, req.user.id, undefined)
    return res.json(result)
  } catch (error) {
    console.error('GET /api/cycles/:id error:', error)
    return res.status(500).json({ error: 'database error' })
  }
})

cycleRouter.get('/latest/:bookclub_id', userExtractor, authorizeBookclub((req) => req.params.bookclub_id), async (req: Request<{ bookclub_id: string }>, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'user not found' })
  }
  const { bookclub_id } = req.params
  try {
    const result = await getLatestCycleByBookclub(bookclub_id)
    return res.json(result)
  } catch (error) {
    console.error('GET /api/cycles/latest/:id error:', error)
    return res.status(500).json({ error: 'database error' })
  }
})

cycleRouter.post(
  '/',
  userExtractor,
  authorizeBookclub((req) => requestedBookclubId(req), true),
  async (req: Request<unknown, unknown, CycleRequest>, res: Response) => {
    if (!req.user) {
      return res.status(401).json({ error: 'user not found' })
    }

    const newCycle: CycleRequest = req.body
    if (!newCycle.bookclub_id || newCycle.proposalEnd === undefined || newCycle.votingEnd === undefined) {
      return res.status(400).json({ error: 'bookclub_id, proposalEnd, and votingEnd are required!' })
    }

    const proposalEnd = parseCycleDate(newCycle.proposalEnd)
    const votingEnd = parseCycleDate(newCycle.votingEnd)
    if (!proposalEnd || !votingEnd) {
      return res.status(400).json({ error: 'Invalid cycle date!' })
    }
    if (proposalEnd >= votingEnd) {
      return res.status(400).json({ error: 'Voting end must be after proposal end!' })
    }

    try {
      if (newCycle.votingSystem !== undefined && !validVotingSystem(newCycle.votingSystem)) {
        return res.status(400).json({ error: 'Invalid voting system!' })
      }

      const parsedCycle = parseNewCycle(newCycle)
      if (!parsedCycle) {
        return res.status(400).json({ error: 'invalid request body' })
      }

      const createdCycle = await createCycle(parsedCycle)
      return res.json(createdCycle)
    } catch (error) {
      console.error('POST /api/cycles error:', error)
      return res.status(500).json({ error: 'database error' })
    }
  }
)

cycleRouter.put(
  '/:id',
  userExtractor,
  async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'User not found' })
    }

    try {
      const cycleParam: unknown = req.params.id
      const cycleId = typeof cycleParam === 'string'
        ? cycleParam
        : Array.isArray(cycleParam) && typeof cycleParam[0] === 'string'
          ? cycleParam[0]
          : undefined
      if (!cycleId) {
        return res.status(404).json({ error: 'Cycle not found' })
      }

      const cycle = await prisma.cycle.findUnique({
        where: { id: cycleId },
        select: { bookclub_id: true }
      })
      if (!cycle) {
        return res.status(404).json({ error: 'Cycle not found' })
      }

      const membership = await prisma.bookClubMembers.findFirst({
        where: {
          bookclub_id: cycle.bookclub_id,
          user_id: req.user.id
        },
        select: { user_role: true }
      })
      if (!membership) {
        return res.status(400).json({ error: 'User is not member of book club!' })
      }
      if (membership.user_role !== 0) {
        return res.status(403).json({ error: 'User is not admin of book club!' })
      }

      req.membership = membership
      return next()
    } catch (error) {
      console.error('PUT /api/cycles/:id authorization error:', error)
      return res.status(500).json({ error: 'database error' })
    }
  },
  async (req: Request<{ id: string }, unknown, CycleRequest>, res: Response) => {
    if (!req.user) {
      return res.status(401).json({ error: 'user not found' })
    }

    const { id } = req.params

    try {
      const response = await updateCycle(id, req.user.id, req.body)
      if (!response.ok) {
        return res.status(response.status).json({ error: response.error })
      }
      return res.json(response.updated)
    } catch (error) {
      console.error('PUT /api/cycles/:id error:', error)
      return res.status(500).json({ error: 'database error' })
    }
  }
)
export default cycleRouter
