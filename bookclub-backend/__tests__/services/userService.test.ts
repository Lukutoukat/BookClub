import {prisma} from "../../db.ts";
import bcrypt from 'bcrypt'
import {
    userCreationRequestSchema as schema,
    passwordChangeRequestSchema,
    isExistingUser,
    registerUser,
    changePassword
} from '../../services/userService.ts'

jest.mock('../../db.ts', () => ({prisma: {user: {findFirst: jest.fn(), findUnique: jest.fn(), create: jest.fn(), updateMany: jest.fn()}}}))
jest.mock('bcrypt')

const user = {email: 'a@b.com', name: 'Alice', password: 'secretsecret'}
const findFirst = prisma.user.findFirst as jest.Mock
const findUnique = prisma.user.findUnique as jest.Mock
const create = prisma.user.create as jest.Mock
const update = prisma.user.updateMany as jest.Mock

describe('userService', () => {
    beforeEach(() => jest.clearAllMocks())

    test('schema succeeds with valid input', () => {
        expect(schema.safeParse(user).success).toBe(true)
    })

    test('schema fails with incomplete inputs', () => {
        for (const k of Object.keys(user)) {
            expect(schema.safeParse({...user, [k]: null}).success).toBe(false)
        }
        expect(schema.safeParse({...user, name: ''}).success).toBe(false)
        expect(schema.safeParse({...user, name: 'A'}).success).toBe(true)
        expect(schema.safeParse({}).success).toBe(false)
        expect(schema.safeParse(null).success).toBe(false)
    })

    test('registration password must not exceed bcrypt’s 72-byte limit', () => {
        expect(schema.safeParse({...user, password: 'a'.repeat(72)}).success).toBe(true)
        expect(schema.safeParse({...user, password: 'a'.repeat(73)}).success).toBe(false)
        expect(schema.safeParse({...user, password: '€'.repeat(25)}).success).toBe(false)
    })

    test('isExistingUser reflects db result', async () => {
        findFirst.mockResolvedValue({id: 1})
        expect(await isExistingUser(user.email, user.name)).toBe(true)

        findFirst.mockResolvedValue(null)
        expect(await isExistingUser(user.email, user.name)).toBe(false)
    })

    test('isExistingUser propagates database failures', async () => {
        findFirst.mockRejectedValueOnce(new Error('Database error'))
        await expect(isExistingUser(user.email, user.name)).rejects.toThrow('Database error')
    })

    test('registerUser hashes password and returns id', async () => {
        ;(bcrypt.hash as jest.Mock).mockResolvedValue('HASH')
        create.mockResolvedValue({id: 1})

        const result = await registerUser(user.email, user.name, user.password)
        expect(result.id).toEqual(1)

        const {data} = create.mock.calls[0][0]
        expect(data).toMatchObject({
            email: user.email,
            name: user.name,
            password_hash: 'HASH'
        })
        expect(data.password_hash).not.toBe(user.password)
    })

    test('password change schema requires current password and a 10-character new password', () => {
        expect(passwordChangeRequestSchema.safeParse({
            currentPassword: 'old-password',
            newPassword: 'new-password'
        }).success).toBe(true)
        expect(passwordChangeRequestSchema.safeParse({
            currentPassword: '',
            newPassword: 'new-password'
        }).success).toBe(false)
        expect(passwordChangeRequestSchema.safeParse({
            currentPassword: 'old-password',
            newPassword: 'short'
        }).success).toBe(false)
    })

    test('changePassword rejects incorrect current password without updating', async () => {
        findUnique.mockResolvedValue({password_hash: 'HASH'})
        ;(bcrypt.compare as jest.Mock).mockResolvedValue(false)

        const result = await changePassword('user-1', 'wrong-password', 'new-password')

        expect(result).toBe('invalid_current_password')
        expect(update).not.toHaveBeenCalled()
        expect(bcrypt.hash).not.toHaveBeenCalled()
    })

    test('changePassword rejects reusing the current password without updating', async () => {
        findUnique.mockResolvedValue({password_hash: 'HASH'})
        ;(bcrypt.compare as jest.Mock)
            .mockResolvedValueOnce(true)
            .mockResolvedValueOnce(true)

        const result = await changePassword('user-1', 'current-password', 'current-password')

        expect(result).toBe('same_password')
        expect(bcrypt.compare).toHaveBeenNthCalledWith(1, 'current-password', 'HASH')
        expect(bcrypt.compare).toHaveBeenNthCalledWith(2, 'current-password', 'HASH')
        expect(update).not.toHaveBeenCalled()
        expect(bcrypt.hash).not.toHaveBeenCalled()
    })

    test('changePassword hashes and stores the new password after verification', async () => {
        findUnique.mockResolvedValue({password_hash: 'OLD_HASH', session_version: 3})
        ;(bcrypt.compare as jest.Mock)
            .mockResolvedValueOnce(true)
            .mockResolvedValueOnce(false)
        ;(bcrypt.hash as jest.Mock).mockResolvedValue('NEW_HASH')
        update.mockResolvedValue({count: 1})

        const result = await changePassword('user-1', 'old-password', 'new-password')

        expect(result).toEqual({sessionVersion: 4})
        expect(bcrypt.compare).toHaveBeenNthCalledWith(1, 'old-password', 'OLD_HASH')
        expect(bcrypt.compare).toHaveBeenNthCalledWith(2, 'new-password', 'OLD_HASH')
        expect(bcrypt.hash).toHaveBeenCalledWith('new-password', 10)
        expect(update).toHaveBeenCalledWith({
            where: {id: 'user-1', password_hash: 'OLD_HASH', session_version: 3},
            data: {password_hash: 'NEW_HASH', session_version: {increment: 1}}
        })
    })

    test('changePassword rejects a concurrent password change', async () => {
        findUnique.mockResolvedValue({password_hash: 'OLD_HASH', session_version: 3})
        ;(bcrypt.compare as jest.Mock).mockResolvedValueOnce(true).mockResolvedValueOnce(false)
        ;(bcrypt.hash as jest.Mock).mockResolvedValue('NEW_HASH')
        update.mockResolvedValue({count: 0})

        expect(await changePassword('user-1', 'old-password', 'new-password')).toBe('invalid_current_password')
    })

    test('changePassword reports a missing user', async () => {
        findUnique.mockResolvedValue(null)

        const result = await changePassword('missing-user', 'old-password', 'new-password')

        expect(result).toBe('user_not_found')
        expect(bcrypt.compare).not.toHaveBeenCalled()
        expect(update).not.toHaveBeenCalled()
    })
})