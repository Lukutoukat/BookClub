import request from 'supertest'
import bcrypt from 'bcrypt'

jest.mock('../db.ts', () => ({
  prisma: { user: { findUnique: jest.fn(), updateMany: jest.fn() } }
}))

import { app } from '../index.ts'
import { prisma } from '../db.ts'

test('changing a password revokes other tokens and refreshes the current session', async () => {
  process.env.SECRET = 'testsecret'
  const user = {
    id: 'user-1',
    name: 'reader',
    email: 'reader@example.com',
    password_hash: await bcrypt.hash('old-password', 10),
    session_version: 0
  }
  ;(prisma.user.findUnique as jest.Mock).mockImplementation(async () => ({ ...user }))
  ;(prisma.user.updateMany as jest.Mock).mockImplementation(async ({ where, data }) => {
    if (where.password_hash !== user.password_hash || where.session_version !== user.session_version) {
      return { count: 0 }
    }
    user.password_hash = data.password_hash
    user.session_version += data.session_version.increment
    return { count: 1 }
  })

  const login = () => request(app).post('/api/login').send({ username: user.name, password: 'old-password' })
  const first = await login()
  const second = await login()
  expect(first.status).toBe(200)
  expect(second.status).toBe(200)

  const changed = await request(app)
    .patch('/api/users/password')
    .auth(first.body.token, { type: 'bearer' })
    .send({ currentPassword: 'old-password', newPassword: 'new-password' })
  expect(changed.status).toBe(200)

  for (const token of [first.body.token, second.body.token]) {
    expect((await request(app).get('/api/login/me').auth(token, { type: 'bearer' })).status).toBe(401)
  }
  expect((await request(app).get('/api/login/me').auth(changed.body.token, { type: 'bearer' })).status).toBe(200)
  expect((await login()).status).toBe(401)
  expect((await request(app).post('/api/login').send({ username: user.name, password: 'new-password' })).status).toBe(200)
})
