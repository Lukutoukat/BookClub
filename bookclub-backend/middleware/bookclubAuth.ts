import { type Request, type Response, type NextFunction } from 'express'
import { prisma } from '../db.ts'

type ResolvedBookclubId = string | string[] | undefined | null
type ResolveBookclubId = (req: Request) => ResolvedBookclubId | Promise<ResolvedBookclubId>

export function authorizeBookclub(
  getBookclubId: ResolveBookclubId, adminOnly?: boolean) {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'User not found' })
    }

    const rawId = await getBookclubId(req)
    const bookclubId = Array.isArray(rawId) ? rawId[0] : rawId
    if (!bookclubId) {
      return res.status(404).json({ error: 'Bookclub not found' })
    }

    const member = await prisma.bookClubMembers.findFirst({
      where: {
        bookclub_id: bookclubId,
        user_id: req.user.id
      },
      select: { user_role: true }
    })

    if (!member) {
      return res.status(400).json({ error: 'User is not member of book club!' })
    }

    if (adminOnly && member.user_role !== 0) {
      return res.status(403).json({ error: 'User is not admin of book club!' })
    }

    req.membership = member
    return next()
  }
}