/// <reference types="jest" />

import request from 'supertest'
import jwt from 'jsonwebtoken'

jest.mock('../db.ts', () => ({
    prisma: {
        bookClubMembers: {
            findFirst: jest.fn()
        },
        cycle: {
            create: jest.fn(),
            findMany: jest.fn(),
            findUnique: jest.fn(),
            findFirst: jest.fn(),
            update: jest.fn()
        },
        bookProposed: {
            findMany: jest.fn()
        },
        bookVoted: {
            deleteMany: jest.fn()
        },
        $transaction: jest.fn(),
        user: {
            findUnique: jest.fn()
        }
    }
}))

// Mock userExtractor so we can simulate a request that passes the middleware
// but does NOT have req.user set (needed to cover the route's `else` branch).
// Normal requests still require a valid Bearer token.
jest.mock('../middleware/userExtractor.ts', () => {
    const jwt = require('jsonwebtoken')
    return {
        __esModule: true,
        default: (req: any, res: any, next: any) => {
            // Test hook: skip auth entirely, no req.user set
            if (req.headers['x-no-user'] === 'true') {
                return next()
            }
            try {
                const auth = req.headers.authorization
                if (!auth || !auth.startsWith('Bearer ')) {
                    return res.status(401).json({error: 'invalid token'})
                }
                const decoded = jwt.verify(auth.slice(7), process.env.SECRET)
                req.user = {id: (decoded as any).id}
                next()
            } catch {
                return res.status(401).json({error: 'invalid token'})
            }
        }
    }
})

import {app} from '../index.ts'
import {prisma} from '../db.ts'
import {createCycle, parseCycle, updateCycle} from '../services/cycleService.ts'

const authHeaders = () => {
    if (!process.env.SECRET) {
        process.env.SECRET = 'testsecret'
    }

    return {
        Authorization: `Bearer ${jwt.sign({id: '1'}, process.env.SECRET)}`
    }
}

describe('/api/cycles', () => {
    beforeEach(() => {
        jest.clearAllMocks()
        ;(prisma.$transaction as jest.Mock).mockImplementation((callback) => callback(prisma))
        jest.spyOn(console, 'error').mockImplementation(() => {
        })
        process.env.SECRET = 'testsecret'
        ;(prisma.user.findUnique as jest.Mock).mockResolvedValue({
            id: '1',
            email: 'matti@test.com',
            name: 'matti'
        })
        ;(prisma.bookClubMembers.findFirst as jest.Mock).mockResolvedValue({
            user_role: 0
        })
    })

    afterEach(() => {
        jest.restoreAllMocks()
    })

    const mockCycle = {
        bookclub_id: '00000000-0000-4000-8000-000000000001',
        proposalEnd: '2026-06-30',
        votingEnd: '2026-07-01',
        votingSystem: 'binary'
    }
    const createdCycle = {
        id: 'cycle-1',
        ...mockCycle,
        createdAt: new Date('2026-06-01T00:00:00.000Z'),
        proposalEnd: new Date('2026-06-30T00:00:00.000Z'),
        votingEnd: new Date('2026-07-01T00:00:00.000Z')
    }

    describe('cycle service validation', () => {
        it('parses complete cycle records including their IDs', () => {
            expect(parseCycle(createdCycle)).toEqual(createdCycle)
        })

        it('rejects cycle records without an ID', () => {
            const {id: _id, ...cycleWithoutId} = createdCycle

            expect(parseCycle(cycleWithoutId)).toBeUndefined()
        })

        it('returns not found when updating a missing cycle', async () => {
            ;(prisma.cycle.findUnique as jest.Mock).mockResolvedValue(null)

            await expect(updateCycle('missing-cycle', '1', {
                proposalEnd: '2026-06-30'
            })).resolves.toEqual({
                error: 'Cycle not found',
                status: 404
            })
        })

        it('omits unsupported voting systems from created cycle output', async () => {
            const cycleWithoutVotingSystem = {
                id: 'cycle-2',
                bookclub_id: mockCycle.bookclub_id,
                proposalEnd: new Date('2026-06-30T00:00:00.000Z'),
                votingEnd: new Date('2026-07-01T00:00:00.000Z'),
                createdAt: new Date('2026-06-01T00:00:00.000Z'),
                votingSystem: 'unsupported'
            }
            ;(prisma.cycle.create as jest.Mock).mockResolvedValue(cycleWithoutVotingSystem)
            jest.spyOn(console, 'log').mockImplementation(() => {})

            const result = await createCycle({
                bookclub_id: mockCycle.bookclub_id,
                proposalEnd: new Date('2026-06-30'),
                votingEnd: new Date('2026-07-01')
            })

            expect(result.votingSystem).toBeUndefined()
        })

        it('returns validation errors for invalid non-date update fields', async () => {
            const result = await updateCycle('cycle-1', '1', {
                votingSystem: 'unsupported'
            })

            expect(result.status).toBe(400)
            expect(result.error).toBeTruthy()
            expect(prisma.cycle.findUnique).not.toHaveBeenCalled()
        })
    })

    describe('POST', () => {
        it('creates cycles', async () => {
            ;(prisma.bookClubMembers.findFirst as jest.Mock).mockResolvedValue({
                user_role: 0
            })
            ;(prisma.cycle.create as jest.Mock).mockResolvedValue(createdCycle)

            const response = await request(app).post('/api/cycles').set(authHeaders()).send(mockCycle)

            expect(prisma.cycle.create).toHaveBeenCalledTimes(1)
            expect(prisma.cycle.create).toHaveBeenCalledWith({
                data: {
                    bookclub_id: '00000000-0000-4000-8000-000000000001',
                    proposalEnd: new Date('2026-06-30'),
                    votingEnd: new Date('2026-07-01'),
                    votingSystem: 'binary'
                }
            })

            expect(response.status).toBe(200)
            expect(response.body).toEqual({
                id: createdCycle.id,
                bookclub_id: createdCycle.bookclub_id,
                proposalEnd: createdCycle.proposalEnd.toISOString(),
                votingEnd: createdCycle.votingEnd.toISOString(),
                votingSystem: createdCycle.votingSystem,
                createdAt: createdCycle.createdAt.toISOString()
            })
        })

        it('requires club ID and both phase dates', async () => {
            const response = await request(app)
                .post('/api/cycles')
                .set(authHeaders())
                .send({bookclub_id: '1'})

            expect(response.status).toBe(400)
            expect(response.body).toEqual({error: 'bookclub_id, proposalEnd, and votingEnd are required!'})
            expect(prisma.cycle.create).not.toHaveBeenCalled()
        })

        it('rejects a request body without a resolvable bookclub ID', async () => {
            const response = await request(app)
                .post('/api/cycles')
                .set(authHeaders())
                .set('Content-Type', 'application/json')
                .send('[]')

            expect(response.status).toBe(404)
            expect(response.body).toEqual({error: 'Bookclub not found'})
            expect(prisma.cycle.create).not.toHaveBeenCalled()
        })

        it('rejects invalid or reversed phase dates on creation', async () => {
            for (const payload of [
                {...mockCycle, proposalEnd: 'not-a-date'},
                {...mockCycle, proposalEnd: '2026-07-02', votingEnd: '2026-07-01'}
            ]) {
                const response = await request(app).post('/api/cycles').set(authHeaders()).send(payload)
                expect(response.status).toBe(400)
            }
            expect(prisma.cycle.create).not.toHaveBeenCalled()
        })

        it('rejects a malformed club ID after authorization', async () => {
            const response = await request(app)
                .post('/api/cycles')
                .set(authHeaders())
                .send({
                    ...mockCycle,
                    bookclub_id: 'not-a-uuid'
                })

            expect(response.status).toBe(400)
            expect(response.body).toEqual({error: 'invalid request body'})
            expect(prisma.cycle.create).not.toHaveBeenCalled()
        })

        it('returns 500 if create fails', async () => {
            ;(prisma.bookClubMembers.findFirst as jest.Mock).mockResolvedValue({
                user_role: 0
            })
            ;(prisma.cycle.create as jest.Mock).mockRejectedValue(new Error('Database failed'))

            const response = await request(app).post('/api/cycles').set(authHeaders()).send(mockCycle)

            expect(prisma.cycle.create).toHaveBeenCalledTimes(1)

            expect(response.status).toBe(500)
            expect(response.body).toEqual({
                error: 'database error'
            })
        })

        it('returns 400 if user is not a member of book club', async () => {
            ;(prisma.bookClubMembers.findFirst as jest.Mock).mockResolvedValue(null)

            const response = await request(app).post('/api/cycles').set(authHeaders()).send({
                bookclub_id: '2',
                proposalEnd: '2026-06-30',
                votingEnd: '2026-07-01'
            })

            expect(prisma.bookClubMembers.findFirst).toHaveBeenCalledTimes(1)
            expect(prisma.bookClubMembers.findFirst).toHaveBeenCalledWith({
                where: {
                    bookclub_id: '2',
                    user_id: '1'
                },
                select: {user_role: true}
            })

            expect(response.status).toBe(400)
            expect(response.body).toEqual({
                error: 'User is not member of book club!'
            })
        })

        it('returns 403 if user is not admin of book club', async () => {
            ;(prisma.bookClubMembers.findFirst as jest.Mock).mockResolvedValue({
                user_role: 1
            })

            const response = await request(app).post('/api/cycles').set(authHeaders()).send({
                bookclub_id: '3',
                proposalEnd: '2026-06-30',
                votingEnd: '2026-07-01'
            })

            expect(prisma.bookClubMembers.findFirst).toHaveBeenCalledTimes(1)
            expect(prisma.bookClubMembers.findFirst).toHaveBeenCalledWith({
                where: {
                    bookclub_id: '3',
                    user_id: '1'
                },
                select: {user_role: true}
            })

            expect(response.status).toBe(403)
            expect(response.body).toEqual({
                error: 'User is not admin of book club!'
            })
        })

        it('returns 400 if voting system is invalid', async () => {
            ;(prisma.bookClubMembers.findFirst as jest.Mock).mockResolvedValue({
                user_role: 0
            })

            const response = await request(app).post('/api/cycles').set(authHeaders()).send({
                bookclub_id: '1',
                proposalEnd: '2026-06-30',
                votingEnd: '2026-07-01',
                votingSystem: 'invalid-system!'
            })

            expect(response.status).toBe(400)
            expect(response.body).toEqual({
                error: 'Invalid voting system!'
            })
            expect(prisma.cycle.create).not.toHaveBeenCalled()
        })

        it('accepts three-level voting system', async () => {
            ;(prisma.bookClubMembers.findFirst as jest.Mock).mockResolvedValue({
                user_role: 0
            })
            ;(prisma.cycle.create as jest.Mock).mockResolvedValue({
                ...createdCycle,
                votingSystem: 'three-level'
            })

            const response = await request(app)
                .post('/api/cycles')
                .set(authHeaders())
                .send({...mockCycle, votingSystem: 'three-level'})

            expect(response.status).toBe(200)
            expect(prisma.cycle.create).toHaveBeenCalledTimes(1)
        })

        it('accepts missing voting system when required dates are provided', async () => {
            ;(prisma.bookClubMembers.findFirst as jest.Mock).mockResolvedValue({
                user_role: 0
            })
            ;(prisma.cycle.create as jest.Mock).mockResolvedValue(createdCycle)

            const response = await request(app)
                .post('/api/cycles')
                .set(authHeaders())
                .send({
                    bookclub_id: '00000000-0000-4000-8000-000000000001',
                    proposalEnd: '2026-06-30',
                    votingEnd: '2026-07-01'
                })

            expect(response.status).toBe(200)
            expect(prisma.cycle.create).toHaveBeenCalledTimes(1)
        })

        it('returns 401 if user is not authenticated', async () => {
            const response = await request(app).post('/api/cycles').send(mockCycle)

            expect(response.status).toBe(401)
            expect(response.body).toEqual({error: 'invalid token'})
        })

        it('returns 401 if middleware passes through without req.user', async () => {
            const response = await request(app)
                .post('/api/cycles')
                .set('x-no-user', 'true')
                .send(mockCycle)

            expect(response.status).toBe(401)
            expect(response.body).toEqual({error: 'User not found'})
        })
    })

    describe('GET /latest/:bookclub_id', () => {
        it('returns the latest cycle', async () => {
            const mockcycle = {
                    id: '1',
                    bookclub_id: '1',
                    createdAt: '2026-06-11T13:17:37.803Z',
                    proposalEnd: '2026-06-25T13:17:35.775Z',
                    votingEnd: '2026-07-09T13:17:35.776Z'
                }
            ;(prisma.cycle.findFirst as jest.Mock).mockResolvedValue(mockcycle)

            const response = await request(app).get('/api/cycles/latest/1').set(authHeaders())

            expect(response.status).toBe(200)
            expect(response.body).toEqual(mockcycle)
            expect(prisma.cycle.findFirst).toHaveBeenCalledTimes(1)
            expect(prisma.cycle.findFirst).toHaveBeenCalledWith({
                where: {bookclub_id: '1'},
                orderBy: {createdAt: 'desc'}
            })
        })

        it('returns null when no cycle exists', async () => {
            ;(prisma.cycle.findFirst as jest.Mock).mockResolvedValue(null)

            const response = await request(app).get('/api/cycles/latest/1').set(authHeaders())

            expect(response.status).toBe(200)
            expect(response.body).toBeNull()
        })

        it('returns 500 if the latest-cycle query fails', async () => {
            ;(prisma.cycle.findFirst as jest.Mock).mockRejectedValue(new Error('Database failed'))

            const response = await request(app).get('/api/cycles/latest/1').set(authHeaders())

            expect(response.status).toBe(500)
            expect(response.body).toEqual({error: 'database error'})
        })
    })

    describe('GET /:id', () => {
        it('returns all cycles of the bookclub', async () => {
            const mockcycles = [
                    {id: '1', bookclub_id: '1'},
                    {id: '2', bookclub_id: '1'}
                ]
            ;(prisma.cycle.findMany as jest.Mock).mockResolvedValue(mockcycles)

            const response = await request(app).get('/api/cycles/1').set(authHeaders())

            expect(response.status).toBe(200)
            expect(response.body).toEqual(mockcycles)
            expect(prisma.cycle.findMany).toHaveBeenCalledTimes(1)
            expect(prisma.cycle.findMany).toHaveBeenCalledWith({
                take: undefined,
                where: {bookclub_id: '1'},
                orderBy: {createdAt: 'desc'}
            })
        })

        it('returns 500 if findMany fails', async () => {
            ;(prisma.cycle.findMany as jest.Mock).mockRejectedValue(new Error('Database failed'))

            const response = await request(app).get('/api/cycles/1').set(authHeaders())

            expect(response.status).toBe(500)
            expect(response.body).toEqual({error: 'database error'})
        })
    })

    describe('PUT', () => {
        const existingCycle = {
            id: '1',
            bookclub_id: '1',
            createdAt: '2026-06-11T13:17:37.803Z',
            proposalEnd: '2026-06-25T13:17:35.775Z',
            votingEnd: '2026-07-09T13:17:35.776Z'
        }

        it('rejects a request that reaches the route without an extracted user', async () => {
            const response = await request(app)
                .put('/api/cycles/1')
                .set('x-no-user', 'true')
                .send({proposalEnd: '2026-06-30'})

            expect(response.status).toBe(401)
            expect(response.body).toEqual({error: 'User not found'})
            expect(prisma.cycle.findUnique).not.toHaveBeenCalled()
        })

        it('updates proposalEnd and votingEnd', async () => {
            ;(prisma.cycle.findUnique as jest.Mock).mockResolvedValue(existingCycle)
            ;(prisma.bookClubMembers.findFirst as jest.Mock).mockResolvedValue({user_role: 0})
            ;(prisma.cycle.update as jest.Mock).mockResolvedValue({
                ...existingCycle,
                proposalEnd: '2026-06-30',
                votingEnd: '2026-07-01'
            })

            const response = await request(app)
                .put('/api/cycles/1')
                .set(authHeaders())
                .send({proposalEnd: '2026-06-30', votingEnd: '2026-07-01'})

            expect(response.status).toBe(200)
            expect(prisma.cycle.findUnique).toHaveBeenCalledWith({
                where: {id: '1'},
                select: {bookclub_id: true}
            })
            expect(prisma.bookClubMembers.findFirst).toHaveBeenCalledWith({
                where: {bookclub_id: '1', user_id: '1'},
                select: {user_role: true}
            })
            expect(prisma.cycle.update).toHaveBeenCalledTimes(1)
            expect(prisma.cycle.update).toHaveBeenCalledWith({
                where: {id: '1'},
                data: {
                    proposalEnd: new Date('2026-06-30'),
                    votingEnd: new Date('2026-07-01')
                }
            })
        })

        it('updates only proposalEnd when only proposalEnd is provided', async () => {
            ;(prisma.cycle.findUnique as jest.Mock).mockResolvedValue(existingCycle)
            ;(prisma.bookClubMembers.findFirst as jest.Mock).mockResolvedValue({user_role: 0})
            ;(prisma.cycle.update as jest.Mock).mockResolvedValue(existingCycle)

            await request(app)
                .put('/api/cycles/1')
                .set(authHeaders())
                .send({proposalEnd: '2026-06-30'})

            expect(prisma.cycle.update).toHaveBeenCalledWith({
                where: {id: '1'},
                data: {proposalEnd: new Date('2026-06-30')}
            })
        })

        it('updates only votingEnd when only votingEnd is provided', async () => {
            ;(prisma.cycle.findUnique as jest.Mock).mockResolvedValue(existingCycle)
            ;(prisma.bookClubMembers.findFirst as jest.Mock).mockResolvedValue({user_role: 0})
            ;(prisma.cycle.update as jest.Mock).mockResolvedValue(existingCycle)

            await request(app)
                .put('/api/cycles/1')
                .set(authHeaders())
                .send({votingEnd: '2026-07-01'})

            expect(prisma.cycle.update).toHaveBeenCalledWith({
                where: {id: '1'},
                data: {votingEnd: new Date('2026-07-01')}
            })
        })

        it('rejects empty updates', async () => {
            const response = await request(app)
                .put('/api/cycles/1')
                .set(authHeaders())
                .send({})

            expect(response.status).toBe(400)
            expect(response.body).toEqual({error: 'At least one cycle field must be provided!'})
            expect(prisma.cycle.update).not.toHaveBeenCalled()
        })

        it('rejects invalid date values', async () => {
            const response = await request(app)
                .put('/api/cycles/1')
                .set(authHeaders())
                .send({proposalEnd: 'not-a-date'})

            expect(response.status).toBe(400)
            expect(response.body).toEqual({error: 'Invalid cycle date!'})
            expect(prisma.cycle.findUnique).toHaveBeenCalledWith({
                where: {id: '1'},
                select: {bookclub_id: true}
            })
        })

        it('rejects dates where voting ends before proposal ends', async () => {
            ;(prisma.cycle.findUnique as jest.Mock).mockResolvedValue(existingCycle)
            ;(prisma.bookClubMembers.findFirst as jest.Mock).mockResolvedValue({user_role: 0})

            const response = await request(app)
                .put('/api/cycles/1')
                .set(authHeaders())
                .send({proposalEnd: '2026-07-10', votingEnd: '2026-07-09'})

            expect(response.status).toBe(400)
            expect(response.body).toEqual({error: 'Voting end must be after proposal end!'})
            expect(prisma.cycle.findUnique).toHaveBeenCalledWith({where: {id: '1'}})
            expect(prisma.cycle.update).not.toHaveBeenCalled()
        })

        it('preserves votes when only cycle dates change', async () => {
            ;(prisma.cycle.findUnique as jest.Mock).mockResolvedValue(existingCycle)
            ;(prisma.bookClubMembers.findFirst as jest.Mock).mockResolvedValue({user_role: 0})
            ;(prisma.cycle.update as jest.Mock).mockResolvedValue(existingCycle)

            const response = await request(app)
                .put('/api/cycles/1')
                .set(authHeaders())
                .send({proposalEnd: '2026-06-30'})

            expect(response.status).toBe(200)
            expect(prisma.bookVoted.deleteMany).not.toHaveBeenCalled()
        })

        it('clears cycle votes when voting system changes', async () => {
            ;(prisma.cycle.findUnique as jest.Mock).mockResolvedValue({
                ...existingCycle,
                votingSystem: 'three-level'
            })
            ;(prisma.bookClubMembers.findFirst as jest.Mock).mockResolvedValue({user_role: 0})
            ;(prisma.bookProposed.findMany as jest.Mock).mockResolvedValue([{id: 'proposal-1'}, {id: 'proposal-2'}])
            ;(prisma.cycle.update as jest.Mock).mockResolvedValue({
                ...existingCycle,
                votingSystem: 'binary'
            })

            const response = await request(app)
                .put('/api/cycles/1')
                .set(authHeaders())
                .send({votingSystem: 'binary'})

            expect(response.status).toBe(200)
            expect(prisma.bookVoted.deleteMany).toHaveBeenCalledWith({
                where: {proposal_id: {in: ['proposal-1', 'proposal-2']}}
            })
            expect(prisma.cycle.update).toHaveBeenCalledWith({
                where: {id: '1'},
                data: {votingSystem: 'binary'}
            })
        })

        it('returns 404 when the cycle does not exist', async () => {
            ;(prisma.cycle.findUnique as jest.Mock).mockResolvedValue(null)

            const response = await request(app)
                .put('/api/cycles/999')
                .set(authHeaders())
                .send({proposalEnd: '2026-06-30'})

            expect(response.status).toBe(404)
            expect(response.body).toEqual({error: 'Cycle not found'})
            expect(prisma.cycle.update).not.toHaveBeenCalled()
        })

        it('returns 400 if user is not a member of book club', async () => {
            ;(prisma.cycle.findUnique as jest.Mock).mockResolvedValue(existingCycle)
            ;(prisma.bookClubMembers.findFirst as jest.Mock).mockResolvedValue(null)

            const response = await request(app)
                .put('/api/cycles/1')
                .set(authHeaders())
                .send({proposalEnd: '2026-06-30'})

            expect(response.status).toBe(400)
            expect(response.body).toEqual({error: 'User is not member of book club!'})
            expect(prisma.cycle.update).not.toHaveBeenCalled()
        })

        it('returns 403 if user is not an admin of book club', async () => {
            ;(prisma.cycle.findUnique as jest.Mock).mockResolvedValue(existingCycle)
            ;(prisma.bookClubMembers.findFirst as jest.Mock).mockResolvedValue({user_role: 1})

            const response = await request(app)
                .put('/api/cycles/1')
                .set(authHeaders())
                .send({proposalEnd: '2026-06-30'})

            expect(response.status).toBe(403)
            expect(response.body).toEqual({error: 'User is not admin of book club!'})
            expect(prisma.cycle.update).not.toHaveBeenCalled()
        })

        it('returns 500 if findUnique fails', async () => {
            ;(prisma.cycle.findUnique as jest.Mock).mockRejectedValue(new Error('Database failed'))

            const response = await request(app)
                .put('/api/cycles/1')
                .set(authHeaders())
                .send({proposalEnd: '2026-06-30'})

            expect(response.status).toBe(500)
            expect(response.body).toEqual({error: 'database error'})
        })

        it('returns 500 if membership lookup fails', async () => {
            ;(prisma.cycle.findUnique as jest.Mock).mockResolvedValue(existingCycle)
            ;(prisma.bookClubMembers.findFirst as jest.Mock).mockRejectedValue(
                new Error('Database failed')
            )

            const response = await request(app)
                .put('/api/cycles/1')
                .set(authHeaders())
                .send({proposalEnd: '2026-06-30'})

            expect(response.status).toBe(500)
            expect(response.body).toEqual({error: 'database error'})
            expect(prisma.cycle.update).not.toHaveBeenCalled()
        })

        it('returns 500 if update fails', async () => {
            ;(prisma.cycle.findUnique as jest.Mock).mockResolvedValue(existingCycle)
            ;(prisma.bookClubMembers.findFirst as jest.Mock).mockResolvedValue({user_role: 0})
            ;(prisma.cycle.update as jest.Mock).mockRejectedValue(new Error('Database failed'))

            const response = await request(app)
                .put('/api/cycles/1')
                .set(authHeaders())
                .send({proposalEnd: '2026-06-30'})

            expect(response.status).toBe(500)
            expect(response.body).toEqual({error: 'database error'})
        })

        it('returns 401 if user is not authenticated', async () => {
            const response = await request(app).put('/api/cycles/1').send({})

            expect(response.status).toBe(401)
            expect(response.body).toEqual({error: 'invalid token'})
        })

        it('returns 401 if middleware passes through without req.user', async () => {
            const response = await request(app)
                .put('/api/cycles/1')
                .set('x-no-user', 'true')
                .send({})

            expect(response.status).toBe(401)
            expect(response.body).toEqual({error: 'User not found'})
        })
    })
})