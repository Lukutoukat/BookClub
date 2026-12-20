import { type Request, type Response, type NextFunction } from 'express'
import jwt, { type JwtPayload } from 'jsonwebtoken'
import { prisma } from '../db.ts'

interface TokenPayload extends JwtPayload {
  id: string
  sessionVersion?: number
}

const userExtractor = async (req: Request, res: Response, next: NextFunction) => {
  if (!process.env.SECRET) {
    console.error('Auth config error: SECRET environment variable is missing')
    return res.status(500).json({ error: 'server configuration error' })
  }

  if (!req.token) {
    return res.status(401).json({ error: 'token missing' })
  }

  try {
    const decoded = jwt.verify(req.token, process.env.SECRET)
    if (typeof decoded !== 'object' || decoded === null || typeof (decoded as TokenPayload).id !== 'string') {
      return res.status(401).json({ error: 'invalid token' })
    }

    const user = await prisma.user.findUnique({
      where: { id: (decoded as TokenPayload).id }
    })

    if (!user) {
      return res.status(401).json({ error: 'user not found' })
    }

    if (((decoded as TokenPayload).sessionVersion ?? 0) !== user.session_version) {
      return res.status(401).json({ error: 'invalid token' })
    }

    req.user = user
    return next()
  } catch (err) {
    console.error('Auth error:', err)
    if (err instanceof Error && err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'token expired' })
    }
    return res.status(401).json({ error: 'invalid token' })
  }
}

export default userExtractor