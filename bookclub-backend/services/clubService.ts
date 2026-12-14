import {prisma} from "../db.ts";


export const getClub = async (clubId: string) => {
    return await prisma.bookClub.findUnique({where: {id: clubId}})
}

/**
 * Check if user is an admin in the given club.
 */
export const isClubAdmin = async (userId: string, clubId: string): Promise<boolean> => {
    return !!await prisma.bookClubMembers.findFirst({
        where: {user_id: userId, user_role: 0, bookclub_id: clubId}
    })
}

/**
 * Generate a code used for club invite codes.
 */
export const generateInviteCode = (): string => Math.random().toString(36).substring(2, 7).toUpperCase()

/**
 * Generate a new invite code and update it for the given club.
 * @returns The new code
 */
export const refreshClubInviteCode = async (clubId: string): Promise<{newCode: string}> => {
    const newCode = generateInviteCode()
    await prisma.bookClub.update({
        where: { id: clubId },
        data: { invite_code: newCode }
    })
    return { newCode }
}