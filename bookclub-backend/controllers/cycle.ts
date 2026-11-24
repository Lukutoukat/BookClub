import express, { type Request, type Response } from 'express'
import { prisma } from '../db.ts'
import userExtractor from '../middleware/userExtractor.ts'
import { parseCycleDate } from '../utils/cyclePhase.ts'
import { parseNewCycle, createCycle, getCyclesByBookclub, updateCycle } from '../services/cycleService.ts'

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

cycleRouter.get('/:id', userExtractor, async (req: Request<{ id: string }>, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'user not found' })
  }
  const { id } = req.params
  try {
    const result = await getCyclesByBookclub(id, req.user.id, undefined)
    if (!result) {
      return res.status(403).json({ error: 'User is not member of book club!' })
    }
    return res.json(result)
  } catch (error) {
    console.error('GET /api/cycles/:id error:', error)
    return res.status(500).json({ error: 'database error' })
  }
})

cycleRouter.get('/latest/:id', userExtractor, async (req: Request<{ id: string }>, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: 'user not found' })
  }
  const { id } = req.params
  try {
    const result = await getCyclesByBookclub(id, req.user.id, 1)
    if (!result) {
      return res.status(403).json({ error: 'User is not member of book club!' })
    }
    return res.json(result)
  } catch (error) {
    console.error('GET /api/cycles/latest/:id error:', error)
    return res.status(500).json({ error: 'database error' })
  }
})

cycleRouter.post(
  '/',
  userExtractor,
  async (req: Request<unknown, unknown, CycleRequest>, res: Response) => {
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
    if (req.user) {
      try {
        const result = await prisma.bookClubMembers.findFirst({ // might be worth moving this into a funtion in the future userService
          where: {
            bookclub_id: newCycle.bookclub_id,
            user_id: req.user.id
          },
          select: { user_role: true }
        })
        if (!result) {
          return res.status(400).json({ error: 'User is not member of book club!' })
        }
        if (result.user_role !== 0) {
          return res.status(403).json({ error: 'User is not admin of book club!' })
        }
        if (newCycle.votingSystem !== undefined && !validVotingSystem(newCycle.votingSystem)) {
          return res.status(400).json({ error: 'Invalid voting system!' })
        }
        const parsedCycle = parseNewCycle(newCycle)
        if (!parsedCycle) {
          return res.status(400).json({error:"invalid request body"})
        }

        const createdCycle = await createCycle(parsedCycle)

        return res.json(createdCycle)
      } catch (error) {
        console.error('POST /api/cycles error:', error)
        return res.status(500).json({ error: 'database error' })
      }
    } else {
      return res.status(401).json({ error: 'user not found' })
    }
  }
)

cycleRouter.put(
  '/:id',
  userExtractor,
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
