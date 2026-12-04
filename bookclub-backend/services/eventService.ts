import * as z from 'zod'
import { prisma } from '../db.ts'

const isValidDate = (value: string) => !Number.isNaN(new Date(value).getTime())

const eventDateSchema = z.string('Invalid input data')
    .refine(isValidDate, 'Invalid input data')

const editPollOptionSchema = z.object({
    id: z.string('Invalid poll data')
        .refine(id => !!id.trim(), 'Invalid poll data')
        .optional(),
    date: z.string('Invalid poll data')
}, 'Invalid poll data')

const editPollSchema = z.object({
    endsAt: z.string('Invalid poll data'),
    options: z.array(editPollOptionSchema, 'Invalid poll data')
        .min(2, 'Invalid poll data')
}, 'Invalid poll data').superRefine((poll, context) => {
    const pollEndDate = new Date(poll.endsAt)
    const optionDates = poll.options.map(option => new Date(option.date))

    if (Number.isNaN(pollEndDate.getTime()) || optionDates.some(date => Number.isNaN(date.getTime()))) {
        context.addIssue({ code: 'custom', message: 'Invalid poll dates' })
        return
    }

    if (pollEndDate <= new Date()) {
        context.addIssue({ code: 'custom', message: 'Poll end date must be in the future' })
        return
    }

    if (optionDates.some(date => date <= pollEndDate)) {
        context.addIssue({ code: 'custom', message: 'Poll option dates must be after the poll end date' })
        return
    }

    if (new Set(optionDates.map(date => date.getTime())).size !== optionDates.length) {
        context.addIssue({ code: 'custom', message: 'Poll option dates must be unique' })
    }
})

export const eventUpdateRequestSchema = z.preprocess(
    body => body ?? {},
    z.object({
        title: z.string('Invalid input data')
            .trim()
            .min(1, 'Invalid input data')
            .optional(),
        description: z.string('Invalid input data')
            .nullable()
            .transform(description => description?.trim() || null)
            .optional(),
        meetingDate: eventDateSchema.optional(),
        poll: editPollSchema.optional()
    }, 'Invalid input data').superRefine((event, context) => {
        if (
            event.title === undefined &&
            event.description === undefined &&
            event.meetingDate === undefined &&
            event.poll === undefined
        ) {
            context.addIssue({ code: 'custom', message: 'No fields to update' })
        }
    })
)

export type EventUpdateRequest = z.infer<typeof eventUpdateRequestSchema>

export async function validateEventUpdate(userId: string, eventId: string, update: EventUpdateRequest) {
    const event = await prisma.event.findUnique({
        where: {
            id: eventId
        },
        include: {
            poll: {
                include: {
                    options: true
                }
            }
        }
    })

    if (!event) {
        return { error: { status: 404, message: 'Event not found' } }
    }

    const member = await prisma.bookClubMembers.findFirst({
        where: {
            bookclub_id: event.bookclub_id,
            user_id: userId
        }
    })

    if (!member || member.user_role !== 0) {
        return { error: { status: 403, message: 'Only club admins can edit events' } }
    }

    if (update.poll !== undefined) {
        if (!event.poll) {
            return { error: { status: 400, message: 'Event does not have a poll' } }
        }

        if (event.poll.endsAt <= new Date() || event.meetingDate !== null) {
            return { error: { status: 409, message: 'Cannot edit finished poll' } }
        }

        const optionIds = update.poll.options.flatMap(option => option.id ? [option.id] : [])

        if (new Set(optionIds).size !== optionIds.length) {
            return { error: { status: 400, message: 'Duplicate option IDs are not allowed' } }
        }

        const existingOptionIds = event.poll.options.map(option => option.id)

        if (!optionIds.every(id => existingOptionIds.includes(id))) {
            return { error: { status: 400, message: 'Invalid poll options' } }
        }
    }

    if (update.meetingDate !== undefined && event.poll) {
        return { error: { status: 400, message: 'Cannot set meetingDate for an event with a poll' } }
    }

    return { event }
}
