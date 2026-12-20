import express, { type Request, type Response } from 'express'
import { prisma } from '../db.ts'
import userExtractor from '../middleware/userExtractor.ts'
import { authLimiter } from '../middleware/rateLimiter.ts'
import {
  changePassword, isExistingUser, registerUser,
  type PasswordChangeRequest,
  type UserCreationRequest,
  passwordChangeRequestSchema,
  userCreationRequestSchema,
} from "../services/userService.ts";
import validateBody from "../middleware/bodyValidator.ts";
import { createSessionToken } from '../services/loginService.ts'

const userRouter = express.Router()

userRouter.post('/',
    validateBody(userCreationRequestSchema),
    async (req: Request<unknown, unknown, UserCreationRequest>, res: Response) => {
      const {email, name, password} = req.body

      const isExisting = await isExistingUser(email, name)
      if (isExisting) {
          return res.status(400).json({ error: 'existing_user' })
      }

      const user = await registerUser(email, name, password)
      return res.json(user)
})

userRouter.patch(
  '/password',
  userExtractor,
  authLimiter,
  validateBody(passwordChangeRequestSchema),
  async (req: Request<unknown, unknown, PasswordChangeRequest>, res: Response) => {
    if (!req.user) {
      return res.status(401).json({ error: 'user not found' })
    }

    const { currentPassword, newPassword } = req.body
    const result = await changePassword(req.user.id, currentPassword, newPassword)

    if (result === 'invalid_current_password') {
      return res.status(400).json({ error: 'invalid_current_password' })
    }
    if (result === 'same_password') {
      return res.status(400).json({ error: 'same_password' })
    }
    if (result === 'user_not_found') {
      return res.status(404).json({ error: 'user not found' })
    }

    const token = createSessionToken({ ...req.user, session_version: result.sessionVersion })
    return res.status(200).json({ token })
  }
)

userRouter.delete('/', userExtractor, async (req: Request, res: Response) => {
  try {

    // Ensure request contains an existing extracted user
    const user = req.user;
    if (!user) {
      res.status(403).json({})
      return;
    }

    // Attempt to delete current user
    const userDeletion = await prisma.user.delete({where: {id: user.id}})
    if (!userDeletion) {
      res.status(500).json({ error: 'User could not be deleted'})
      return;
    }

    res.status(200).json({})
  } catch (error) {
    console.error('DELETE /api/users error:', error)

    res.status(500).json({ error: 'A database error occurred' })
  }
})

export default userRouter
