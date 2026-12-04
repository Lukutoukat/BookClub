import {prisma} from "../../db.ts";
import {generateInviteCode, getClub, isClubAdmin, refreshClubInviteCode} from "../../services/clubService.ts";

jest.mock('../../db.ts', () => ({
    prisma: {
        user: {findFirst: jest.fn(), create: jest.fn()},
        bookClub: {findUnique: jest.fn(), update: jest.fn()},
        bookClubMembers: {findFirst: jest.fn()},
    }
}))

const findClub = prisma.bookClub.findUnique as jest.Mock
const findMember = prisma.bookClubMembers.findFirst as jest.Mock
const updateClub = prisma.bookClub.update as jest.Mock

describe('clubService', () => {

    test('getClub returns correct entry', async () => {
        findClub.mockResolvedValue({ id: "123", field: "test" })
        expect(await getClub("123")).toEqual({ id: "123", field: "test"})

        findClub.mockResolvedValue(undefined)
        expect(await getClub("123")).toBeUndefined()
    })

    test('isClubAdmin identifies an admin of a club correctly', async () => {
        const userId = "123"
        const clubId = "321"

        findMember.mockResolvedValue({id: userId})

        const result = await isClubAdmin(userId, clubId)

        expect(findMember).toHaveBeenCalledWith(
            expect.objectContaining({
                where: {user_id: userId, user_role: 0, bookclub_id: clubId}
            })
        )
        expect(result).toBe(true)
    })

    test('isClubAdmin returns false if query not matched', async () => {
        findMember.mockResolvedValue(undefined)
        expect(await isClubAdmin("123", "321")).toBe(false)
    })

    test('generateInviteCode creates an uppercase code', () => {
        function isUpperCase(str: string) {
            return str === str.toUpperCase() && str !== str.toLowerCase()
        }

        const code = generateInviteCode()
        expect(code.length).toBe(5)
        expect(isUpperCase(code)).toBe(true)
    })

    test('refreshClubInviteCode applies a new code to the given club', async () => {
        updateClub.mockResolvedValue({})

        const {newCode} = await refreshClubInviteCode("123")

        expect(newCode).toHaveLength(5)
        expect(newCode).toBe(newCode.toUpperCase())
        expect(updateClub).toHaveBeenCalledWith({
            where: {id: "123"},
            data: {invite_code: newCode}
        })
    })

})