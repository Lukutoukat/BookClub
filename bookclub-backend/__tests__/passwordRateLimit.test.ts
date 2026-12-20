import request from 'supertest'
import jwt from 'jsonwebtoken'

jest.mock('../db.ts')
jest.mock('../services/userService.ts', () => ({
  ...jest.requireActual('../services/userService.ts'),
  changePassword: jest.fn()
}))

import { app } from '../index.ts'
import { prisma } from '../db.ts'
import { changePassword } from '../services/userService.ts'

it('throttles failed password changes without counting successful ones', async () => {
  process.env.SECRET = 'testsecret'
  ;(prisma.user.findUnique as jest.Mock).mockResolvedValue({ id: '1', name: 'reader', session_version: 0 })
  const mockChangePassword = changePassword as jest.Mock
  const authorization = 'Bearer ' + jwt.sign({ id: '1' }, process.env.SECRET)
  const passwordChange = {
    currentPassword: 'old-password',
    newPassword: 'new-password-123'
  }

  mockChangePassword.mockResolvedValue({ sessionVersion: 1 })
  for (let i = 0; i < 6; i++) {
    const response = await request(app)
      .patch('/api/users/password')
      .set('Authorization', authorization)
      .send(passwordChange)
    expect(response.status).toBe(200)
  }

  mockChangePassword.mockClear().mockResolvedValue('invalid_current_password')
  for (let i = 0; i < 5; i++) {
    const response = await request(app)
      .patch('/api/users/password')
      .set('Authorization', authorization)
      .send(passwordChange)
    expect(response.status).toBe(400)
  }

  const response = await request(app)
    .patch('/api/users/password')
    .set('Authorization', authorization)
    .send(passwordChange)
  expect(response.status).toBe(429)
  expect(mockChangePassword).toHaveBeenCalledTimes(5)
})
