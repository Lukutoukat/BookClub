import express, { type Request, type Response } from 'express'
import userExtractor from '../middleware/userExtractor.ts'
import { loginUser } from '../services/loginService.ts'

const loginRouter = express.Router()

interface LogIn {
  username?: string
  password?: string
}

loginRouter.post('/', async (req: Request, res: Response) => {
  const { username, password } = req.body as LogIn
  if (!password) {
    return res.status(401).end()
  }

  if (!username) {
    return res.status(401).json({
      error: 'Invalid username or password.'
    })
  }

  const result = await loginUser(username, password)
  if (!result) {
    return res.status(401).json({
      error: 'Invalid username or password.'
    })
  }

  return res.status(200).send(result)
})

loginRouter.get('/me', userExtractor, (req: Request, res: Response)=> {
  if (!req.user) {
    res.status(401).json({error: "Invalid token"});
    return
  }

  const {id, name, email} = req.user;
  res.status(200).json({id, name, email});
})

export default loginRouter
