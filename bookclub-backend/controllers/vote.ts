import express, { type Request, type Response } from 'express'
import { prisma } from '../db.ts'
import userExtractor from '../middleware/userExtractor.ts'
import { getCyclePhase } from '../utils/cyclePhase.ts'

const voteRouter = express.Router()

interface VoteRequest {
  id: string
  proposal_id?: string
  user_id?: string
  weight?: number
}

voteRouter.get(
  '/:cycle_id',
  userExtractor,
  async (req: Request<{ cycle_id: string }>, res: Response) => {
    const { cycle_id } = req.params

    if (req.user) {
      try {
        const proposals = await prisma.bookProposed.findMany({
          where: {
            cycle_id: cycle_id
          },
          select: { id: true }
        })

        const proposalIds = proposals.map((p) => p.id)

        const result = await prisma.bookVoted.findMany({
          where: {
            user_id: req.user.id,
            proposal_id: {
              in: proposalIds
            }
          }
        })

        res.json(result)
      } catch (error) {
        console.error('GET /api/vote/:cycle_id error:', error)
        res.status(500).json({ error: 'database error' })
      }
    }
  }
)

voteRouter.put('/:id', userExtractor, async (req: Request<{ id: string }>, res: Response) => {
  const { id } = req.params
  const { weight } = req.body as { weight?: number }

  if (req.user) {
    try {
      const vote = await prisma.bookVoted.findUnique({
        where: { id }
      })

      if (!vote) {
        return res.status(404).json({
          error: 'vote not found'
        })
      }

      if (vote.user_id !== req.user.id) {
        return res.status(403).json({
          error: 'not authorized to update this vote'
        })
      }
      if (!vote.proposal_id) {
        return res.status(404).json({
          error: 'vote has no proposal'
        })
      }
      const proposal = await prisma.bookProposed.findUnique({
        where: { id: vote.proposal_id },
        select: { cycle_id: true }
      })

      if (!proposal || !proposal.cycle_id) {
        return res.status(404).json({
          error: 'proposal or cycle not found'
        })
      }

      const cycle = await prisma.cycle.findUnique({
        where: { id: proposal.cycle_id },
        select: { votingSystem: true, proposalEnd: true, votingEnd: true }
      })

      if (!cycle) {
        return res.status(404).json({
          error: 'cycle not found'
        })
      }
      if (getCyclePhase(cycle) !== 'voting') {
        return res.status(409).json({ error: 'Votes can only be changed during the voting phase!' })
      }

      let allowedWeights: number[]

      if (cycle.votingSystem === 'binary') {
        allowedWeights = [0, 1]
      } else {
        allowedWeights = [0, 2, 3]
      }

      if (typeof weight !== 'number' || !allowedWeights.includes(weight)) {
        return res.status(400).json({
          error: 'Invalid weight for voting system!'
        })
      }

      const result = await prisma.bookVoted.update({
        where: { id },
        data: {
          weight
        }
      })

      return res.json(result)
    } catch (error) {
      console.error('PUT /api/vote/:id error:', error)
      res.status(500).json({ error: 'database error' })
    }
  }
  return
})

voteRouter.post(
  '/',
  userExtractor,
  async (req: Request<unknown, unknown, VoteRequest>, res: Response) => {
    const newVote: VoteRequest = req.body

    if (req.user) {
      try {
        const proposeResult = await prisma.bookProposed.findUnique({
          where: {
            id: newVote.proposal_id
          },
          select: { cycle_id: true, book_id: true }
        })
        if (!proposeResult) {
          console.log('Vote body:', req.body)
          console.log('proposal_id:', newVote.proposal_id)
          res.status(400).json({ error: 'Proposal does not exist!' })
          return
        }
        if (!proposeResult.cycle_id) {
          return res.status(400).json({ error: 'Proposal has no cycle_id' })
        }

        const cycleResult = await prisma.cycle.findUnique({
          where: {
            id: proposeResult.cycle_id
          },
          select: { bookclub_id: true, votingSystem: true, proposalEnd: true, votingEnd: true }
        })
        if (!cycleResult) {
          res.status(400).json({ error: 'Cycle does not exist!' })
          return
        }
		if (getCyclePhase(cycleResult) !== 'voting') {
			res.status(409).json({ error: 'Votes can only be cast during the voting phase!' })
			return
		}
        let allowedWeights: number[]

        if (cycleResult.votingSystem === 'binary') {
          allowedWeights = [0, 1]
        } else {
          allowedWeights = [0, 2, 3]
        }
        if (
          typeof newVote.weight !== 'number' ||
          !allowedWeights.includes(newVote.weight)
        ) {
          res.status(400).json({ error: 'Invalid weight for voting system!' })
          return
        }
        if (proposeResult.book_id === null || proposeResult.book_id === undefined) {
          res.status(400).json({ error: 'Proposal is not associated with a book!' })
          return
        }
        const bookResult = await prisma.book.findUnique({
          where: {
            id: proposeResult.book_id
          },
          select: { id: true }
        })
        if (!bookResult) {
          res.status(400).json({ error: 'Book does not exist!' })
          return
        }

        if (cycleResult.bookclub_id === null || cycleResult.bookclub_id === undefined) {
          res.status(400).json({ error: 'Cycle is not associated with a book club!' })
          return
        }

        const bookClubResult = await prisma.bookClub.findUnique({
          where: {
            id: cycleResult.bookclub_id
          },
          select: { id: true }
        })
        if (!bookClubResult) {
          res.status(400).json({ error: 'Book club does not exist!' })
          return
        }

        const bookClubMembersResult = await prisma.bookClubMembers.findFirst({
          where: {
            bookclub_id: bookClubResult.id,
            user_id: req.user.id
          },
          select: { id: true }
        })
        if (!bookClubMembersResult) {
          res.status(400).json({ error: 'User is not member of book club!' })
          return
        }

        await prisma.bookVoted.create({
          data: {
            proposal_id: newVote.proposal_id,
            user_id: req.user.id,
            weight: newVote.weight
          }
        })
        res.json(newVote)
      } catch (error) {
        console.error('POST /api/vote error:', error)
        res.status(500).json({ error: 'database error' })
      }
    }
    return
  }
)

export default voteRouter
