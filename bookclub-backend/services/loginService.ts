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

export function createSessionToken(user: { id: string, name: string, session_version: number }): string {
  if (!process.env.SECRET) {
    throw new Error('Error with authentication.')
  }

  return jwt.sign(
    { username: user.name, id: user.id, sessionVersion: user.session_version },
    process.env.SECRET,
    { expiresIn: 2629800 }
  )
}

export async function loginUser(username: string, password: string): Promise<LoginResult | null> {
  const user = await prisma.user.findUnique({
    where: { name: username }
  })

  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return null
  }

  return { token: createSessionToken(user), email: user.email, name: user.name }
}
