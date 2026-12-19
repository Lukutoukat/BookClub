import bcrypt from 'bcrypt'
import dotenv from 'dotenv'
import jwt from 'jsonwebtoken'
import { prisma } from '../db.ts'

dotenv.config()

export interface LoginResult {
  token: string
  email: string
  name: string
}

export async function loginUser(username: string, password: string): Promise<LoginResult | null> {
  const user = await prisma.user.findUnique({
    where: { name: username }
  })

  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return null
  }

  if (!process.env.SECRET) {
    throw new Error('Error with authentication.')
  }

  const token = jwt.sign(
    { username: user.name, id: user.id },
    process.env.SECRET,
    { expiresIn: 2629800 }
  )

  return { token, email: user.email, name: user.name }
}
