/// <reference types="jest" />
import request from 'supertest'

jest.mock('../db.ts')
jest.mock('../services/userService.ts', () => ({
    ...jest.requireActual('../services/userService.ts'),
    isExistingUser: jest.fn(),
    registerUser: jest.fn(),
    changePassword: jest.fn(),
}))

import { app } from '../index.ts'
import * as userService from '../services/userService.ts'

const isExistingUser = userService.isExistingUser as jest.Mock
const registerUser = userService.registerUser as jest.Mock

const validUser = {email: 'a@b.com', name: 'Alice', password: 'secretsecret'}

describe('POST /api/users', () => {
    beforeEach(() => {
        jest.clearAllMocks()
        isExistingUser.mockResolvedValue(false)
        registerUser.mockResolvedValue({id: 1})
    })

    it('creates a user and returns only the id', async () => {
        const res = await request(app).post('/api/users').send(validUser)

        expect(res.status).toBe(200)
        expect(res.body).toEqual({id: 1})
    })

    it('calls the services with validated body', async () => {
        await request(app).post('/api/users').send(validUser)

        expect(isExistingUser).toHaveBeenCalledWith(validUser.email, validUser.name)
        expect(registerUser).toHaveBeenCalledWith(validUser.email, validUser.name, validUser.password)
    })

    it('rejects a duplicate user', async () => {
        isExistingUser.mockResolvedValue(true)

        const res = await request(app).post('/api/users').send(validUser)

        expect(res.status).toBe(400)
        expect(res.body).toEqual({error: 'existing_user'})
        expect(registerUser).not.toHaveBeenCalled()
    })

    it('does not report a database lookup error as a duplicate user', async () => {
        isExistingUser.mockRejectedValue(new Error('Database error'))

        const res = await request(app).post('/api/users').send(validUser)

        expect(res.status).toBe(500)
        expect(res.body).not.toEqual({error: 'existing_user'})
        expect(registerUser).not.toHaveBeenCalled()
    })

    it.each([
        ['invalid email', {...validUser, email: 'nope'}],
        ['short password', {...validUser, password: 'secret'}],
        ['password longer than bcrypt limit', {...validUser, password: 'a'.repeat(73)}],
        ['missing name', {...validUser, name: undefined}],
        ['empty name', {...validUser, name: ''}],
    ])('rejects %s before touching any service', async (_label, body) => {
        const res = await request(app).post('/api/users').send(body)

        expect(res.status).toBe(400)
        expect(isExistingUser).not.toHaveBeenCalled()
        expect(registerUser).not.toHaveBeenCalled()
    })
})