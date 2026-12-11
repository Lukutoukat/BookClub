import express, { type Request, type Response } from 'express'
import { prisma } from '../db.ts'
import userExtractor from '../middleware/userExtractor.ts'
import {generateInviteCode, getClub, isClubAdmin, refreshClubInviteCode} from "../services/clubService.ts";

const bookClubRouter = express.Router()

interface BookClub {
  id: string
  name: string
  invite_code?: string | null
  status?: number | null
  owner_id?: string | null
  proposalLimit?: number | null
}

interface ProposalLimitBody {
  proposalLimit: number | null
}

interface StrippedBookClub {
  id: string,
  name: string,
}


/**
 * Function to strip sensitive information from a book club object
 */
function stripBookClub(club: BookClub): StrippedBookClub {
  return {
    id: club.id,
    name: club.name
  }
}

/**
 * GET '/'
 *
 * Method to request all clubs the current user is a part of.
 */
bookClubRouter.get('/', userExtractor, async (req: Request, res: Response) => {
  // Ensure request has a user
  if (!req.user) {
    res.status(401).json({ error: 'Missing user' })
    return
  }

  const userId = req.user.id;
  try {
// Fetch all clubs, where the user is a member or owner
    const resultClubs = await prisma.bookClub.findMany({
      where: {
        OR: [
          {owner_id: userId},
          {BookClubMembers: {some: {user_id: userId}}}
        ]
      },
      include: {
        BookClubMembers: {
          where: {user_id: userId},
          select: {user_role: true}
        }
      }
    })

    // If user is admin of the club, return all info, otherwise return stripped info
    const filteredResults = resultClubs.map(({BookClubMembers, ...club}) => {
      const isAdmin = BookClubMembers.some((m) => m.user_role === 0);

      // Full info
      if (isAdmin) {
        return club;
      }

      // Stripped member info
      return stripBookClub(club);
    })

    res.status(200).json(filteredResults)
  } catch (error) {
    console.error('GET /api/bookclubs error:', error)
    res.status(500).json({ error: 'database error' })
  }
})


/**
 * GET '/:id'
 *
 * Method to get a club by an ID.
 */
bookClubRouter.get('/:id', userExtractor, async (req: Request, res: Response) => {
  // Ensure request has a user
  if (!req.user) {
    res.status(401).json({ error: 'Missing user' })
    return
  }

  const userId = req.user.id;

  try {
    const id = req.params.id as string | undefined

    // Fetch club with given ID and user being a member or owner
    const bookclub = await prisma.bookClub.findUnique({
      where: {
        id: id,
        OR: [{ owner_id: userId }, { BookClubMembers: { some: { user_id: userId } } }]
      }
    })

    if (!bookclub) {
      res.status(404).json({ error: 'Club not found or no permission to access that club'})
      return
    }

    // If owner, return full info
    if (bookclub.owner_id === userId) {
      res.status(200).json(bookclub)
      return
    }

    // If member, return stripped info
    res.status(200).json(stripBookClub(bookclub))
  } catch (error) {
    console.error('GET /api/bookclubs/:id error:', error)
    res.status(500).json({ error: 'database error' })
  }
  return
})

/**
 * PATCH '/:id/proposal-limit'
 * Updates the proposal limit for a book club. Only the owner may update it.
 */
bookClubRouter.patch('/:id/proposal-limit', userExtractor, async (req: Request<{ id: string }, unknown, ProposalLimitBody>, res: Response) => {
  if (!req.user) {
    res.status(401).json({ error: 'Missing user' })
    return
  }

  const id = req.params.id
  const body: unknown = req.body

  if (typeof body !== 'object' || body === null || !('proposalLimit' in body)) {
    res.status(400).json({ error: 'Proposal limit must be a positive whole number or null.' })
    return
  }

  const proposalLimit: unknown = body.proposalLimit

if (proposalLimit !== null && (typeof proposalLimit !== 'number' || !Number.isSafeInteger(proposalLimit) || proposalLimit < 1 || proposalLimit > 2_147_483_647)) {
    res.status(400).json({ error: 'Proposal limit must be a positive whole number or null.' })
    return
  }

  const validProposalLimit: number | null = proposalLimit

  try {
    const club = await prisma.bookClub.findUnique({ where: { id } })
    if (!club) {
      res.status(404).json({ error: 'Unknown club' })
      return
    }
    if (club.owner_id !== req.user.id) {
      res.status(403).json({ error: 'Must be owner of the club to change the proposal limit' })
      return
    }

    const updated = await prisma.bookClub.update({
      where: { id },
      data: { proposalLimit: validProposalLimit }
    })
    res.status(200).json(updated)
  } catch (error) {
    console.error('PATCH /api/bookclubs/:id/proposal-limit error:', error)
    res.status(500).json({ error: 'database error' })
  }
})

/**
 * POST '/'
 *
 * Method to create a new book club.
 * Request body contains new clubs information.
 */
bookClubRouter.post('/', userExtractor, async (req: Request<unknown, unknown, BookClub>, res: Response) => {
    const newBookClub: BookClub = req.body
    newBookClub.invite_code = generateInviteCode()
    if (req.user) {
      try {
        const created = await prisma.bookClub.create({
          data: {
            name: newBookClub.name,
            status: newBookClub.status,
            owner_id: req.user.id,
            invite_code: newBookClub.invite_code
          }
        })
        const addedMember = await prisma.bookClubMembers.create({
          data: {
            user_id: req.user.id,
            user_role: 0,
            bookclub_id: created.id
          }
        })
        if (!addedMember) {
          res.status(500).json({ error: 'database error adding member' })
          return;
        }
        res.json(created)
      } catch (error) {
        console.error('POST /api/bookclubs error:', error)
        res.status(500).json({ error: 'database error' })
      }
      return
    } else {
      res.status(401).json({ error: 'user not found' })
    }
  }
)

/**
 * DELETE '/:id'
 *
 * Method to delete a book club by its ID.
 */
bookClubRouter.delete('/:id', userExtractor, async (req, res) => {
  // Ensure request has a user
  if (!req.user) {
    return res.status(401).json({ error: 'Missing user' })
  }

  const userId = req.user.id;
  const id = req.params.id as string

  try {
    // Find club by ID
    const club = await prisma.bookClub.findUnique({ where: { id } })

    // Ensure club exists
    if (!club) {
      return res.status(404).json({ error: 'Unknown club'})
    }

    // Ensure deleting user is owner
    if (club.owner_id !== userId) {
      return res.status(403).json({ error: 'Must be owner of the club to delete'})
    }

    // Delete club
    await prisma.bookClub.delete({
      where: { id }
    })

    return res.status(204).end()
  } catch (error) {
    console.error('DELETE /api/bookclubs error: ', error)
    return res.status(500).json({ error: 'database error in deleting bookclub' })
  }
})

/**
 * POST '/:id/refresh-code'
 *
 * Method to refresh a clubs invite code
 */
bookClubRouter.post('/:id/refresh-code', userExtractor, async (req, res) => {
  if (!req.user) {
    return res.status(401).json({error: 'Missing user'})
  }

  const userId = req.user.id;
  const clubId = req.params.id as string

  try {
    // Ensure club exists
    const club = await getClub(clubId)
    if (!club) {
      return res.status(404).json({error: 'Club not found'})
    }

    // Ensure user is an admin
    const isAdmin = await isClubAdmin(userId, clubId)
    if (!isAdmin) {
      return res.status(403).json({error: 'Permission denied'})
    }

    // Generate and update code
    const { newCode } = await refreshClubInviteCode(clubId)
    return res.status(200).json({ newCode })
  } catch (error) {
    console.error('POST /api/bookclubs/:id/refresh-code error: ', error)
    return res.status(500).json({error: 'Database error while refreshing code'})
  }
})


export default bookClubRouter
