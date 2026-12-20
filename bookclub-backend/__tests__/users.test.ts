import request from 'supertest'

jest.mock('../db.ts')
jest.mock('../services/userService.ts', () => ({
  ...jest.requireActual('../services/userService.ts'),
  changePassword: jest.fn()
}))

import { app } from '../index.ts'
import jwt from 'jsonwebtoken'
import { prisma } from '../db.ts'
import { changePassword } from '../services/userService.ts'

const mockChangePassword = changePassword as jest.Mock

const authHeaders = () => {
  if (!process.env.SECRET) {
    process.env.SECRET = 'testsecret'
  }

  return {
    Authorization: `Bearer ${jwt.sign({ id: '1' }, process.env.SECRET)}`
  }
}

describe('/api/users', () => {

  beforeAll(() => {
      process.env.SECRET = 'testsecret'
  })

  beforeEach(() => {
    jest.clearAllMocks()
    mockChangePassword.mockResolvedValue({ sessionVersion: 1 })
    ;(prisma.user.findUnique as jest.Mock).mockResolvedValue({
      id: '1',
      email: 'matti@test.com',
      name: 'matti',
      session_version: 0
    })
  })

  describe('PATCH /password', () => {
    const passwordChange = {
      currentPassword: 'old-password',
      newPassword: 'new-password-123'
    }

    it('requires authentication', async () => {
      const response = await request(app).patch('/api/users/password').send(passwordChange)

      expect(response.status).toBe(401)
      expect(mockChangePassword).not.toHaveBeenCalled()
    })

    it('validates the new password length', async () => {
      const response = await request(app)
        .patch('/api/users/password')
        .set(authHeaders())
        .send({ ...passwordChange, newPassword: 'short' })

      expect(response.status).toBe(400)
      expect(response.body).toEqual({ error: 'password_too_short' })
      expect(mockChangePassword).not.toHaveBeenCalled()
    })

    it('verifies the current password and changes it', async () => {
      ;(prisma.user.findUnique as jest.Mock).mockResolvedValue({
        id: '1',
        email: 'matti@test.com',
        name: 'matti',
        session_version: 0
      })

      const response = await request(app)
        .patch('/api/users/password')
        .set(authHeaders())
        .send(passwordChange)

      expect(response.status).toBe(200)
      expect(jwt.verify(response.body.token, 'testsecret')).toMatchObject({ id: '1', sessionVersion: 1 })
      expect(mockChangePassword).toHaveBeenCalledWith(
        '1',
        passwordChange.currentPassword,
        passwordChange.newPassword
      )
    })

    it('rejects an incorrect current password', async () => {
      ;(prisma.user.findUnique as jest.Mock).mockResolvedValue({
        id: '1',
        email: 'matti@test.com',
        name: 'matti',
        session_version: 0
      })
      mockChangePassword.mockResolvedValue('invalid_current_password')

      const response = await request(app)
        .patch('/api/users/password')
        .set(authHeaders())
        .send(passwordChange)

      expect(response.status).toBe(400)
      expect(response.body).toEqual({ error: 'invalid_current_password' })
    })

    it('rejects reusing the current password', async () => {
      mockChangePassword.mockResolvedValue('same_password')

      const response = await request(app)
        .patch('/api/users/password')
        .set(authHeaders())
        .send({ ...passwordChange, newPassword: passwordChange.currentPassword })

      expect(response.status).toBe(400)
      expect(response.body).toEqual({ error: 'same_password' })
    })

  })

  describe('DELETE', () => {

    it('fails with unauthed user', async () => {
      // No auth headers
      const response = await request(app).delete('/api/users').send()
      expect(response.status).toBe(401)
    })

    it('rejects a token for a nonexistent user', async () => {

      // Return null values from db operations
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);
      (prisma.user.delete as jest.Mock).mockResolvedValue(null);

      const response = await request(app).delete('/api/users').set(authHeaders()).send()
      expect(response.status).toBe(401)
      expect(response.body).toEqual({ error: 'user not found' })
    })

    it('succeeds with an authed and existing user', async () => {

      // Return existing user with ID 1
      (prisma.user.findUnique as jest.Mock).mockResolvedValue({
        id: '1',
        email: 'matti@test.com',
        name: 'matti',
        session_version: 0
      });

      // Return deleted user
      const deletionMock = prisma.user.delete as jest.Mock;
      deletionMock.mockResolvedValue({
          id: '1',
          email: 'matti@test.com',
          name: 'matti',
          session_version: 0
        })

      const response = await request(app).delete('/api/users').set(authHeaders()).send()
      expect(response.status).toBe(200)
      expect(deletionMock).toHaveBeenCalled()

    })

    it('fails when delete returns null (user could not be deleted)', async () => {

      (prisma.user.findUnique as jest.Mock).mockResolvedValue({
        id: '1',
        email: 'matti@test.com',
        name: 'matti',
        session_version: 0
      });

      (prisma.user.delete as jest.Mock).mockResolvedValue(null)

      const response = await request(app).delete('/api/users').set(authHeaders()).send()

      expect(response.status).toBe(500)
      expect(response.body).toEqual({ error: 'User could not be deleted' })
    })

    it('handles database error during deletion', async () => {

      (prisma.user.findUnique as jest.Mock).mockResolvedValue({
        id: '1',
        email: 'matti@test.com',
        name: 'matti',
        session_version: 0
      });

      (prisma.user.delete as jest.Mock).mockRejectedValue(new Error('DB error'))

      const response = await request(app).delete('/api/users').set(authHeaders()).send()

      expect(response.status).toBe(500)
      expect(response.body).toEqual({ error: 'A database error occurred' })
    })

  })

})