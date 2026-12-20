
import * as z from 'zod'
import {prisma} from "../db.ts";
import bcrypt from "bcrypt";

export const userCreationRequestSchema = z.object({
    email: z.email("invalid_email"),
    name: z.string("invalid_name").min(1, "invalid_name"),
    password: z.string("invalid_password").min(10, "password_too_short")
}, "invalid_request")

export type UserCreationRequest = z.infer<typeof userCreationRequestSchema>

export const passwordChangeRequestSchema = z.object({
    currentPassword: z.string("invalid_current_password").min(1, "invalid_current_password"),
    newPassword: z.string("invalid_password").min(10, "password_too_short")
        .refine((password) => Buffer.byteLength(password, 'utf8') <= 72, "password_too_long")
}, "invalid_request")

export type PasswordChangeRequest = z.infer<typeof passwordChangeRequestSchema>

export async function isExistingUser(email: string, name: string): Promise<boolean> {
    try {
        const existingUser = await prisma.user.findFirst({
            where: {
                OR: [
                    {name},
                    {email}
                ]
            }
        })
        return !!existingUser;
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    } catch (error) {
        return true
    }
}

export async function registerUser(email: string, name: string, password: string) {
    const saltRounds = 10
    const password_hash = await bcrypt.hash(password, saltRounds)

    return await prisma.user.create({
        data: {
            email: email,
            name: name,
            password_hash: password_hash
        },
        select: {
            id: true,
        }
    })
}

export async function changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string
): Promise<{ sessionVersion: number } | 'invalid_current_password' | 'same_password' | 'user_not_found'> {
    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { password_hash: true, session_version: true }
    })

    if (!user) {
        return 'user_not_found'
    }

    const passwordMatches = await bcrypt.compare(currentPassword, user.password_hash)
    if (!passwordMatches) {
        return 'invalid_current_password'
    }

    const newPasswordMatches = await bcrypt.compare(newPassword, user.password_hash)
    if (newPasswordMatches) {
        return 'same_password'
    }

    const password_hash = await bcrypt.hash(newPassword, 10)
    const { count } = await prisma.user.updateMany({
        where: { id: userId, password_hash: user.password_hash, session_version: user.session_version },
        data: { password_hash, session_version: { increment: 1 } }
    })
    if (count === 0) {
        return 'invalid_current_password'
    }

    return { sessionVersion: user.session_version + 1 }
}