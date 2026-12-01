import {describe, expect, it, vi, beforeEach} from 'vitest'
import {render, screen, waitFor} from '@/utils/test-utils'
import userEvent from '@testing-library/user-event'
import EditEvent from '@/components/EditEvent'
import eventService, {type Event} from '@/services/events'

vi.mock('@/services/events')

const meetingEvent: Event = {
    id: 'event-1',
    bookclub_id: 'club-1',
    cycle_id: null,
    title: 'Book night',
    description: 'Discuss books',
    meetingDate: '2099-01-20T18:00:00.000Z',
    createdAt: '2026-01-01T00:00:00.000Z',
    poll: null
}

const pollEvent: Event = {
    ...meetingEvent,
    meetingDate: null,
    poll: {
        id: 'poll-1',
        endsAt: '2099-01-19T18:00:00.000Z',
        options: [
            {id: 'option-1', date: '2099-01-20T18:00:00.000Z', _count: {votes: 1}, votes: [{user_id: 'user-1'}]},
            {id: 'option-2', date: '2099-01-21T18:00:00.000Z', _count: {votes: 0}, votes: []}
        ]
    }
}

describe('EditEvent', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('submits updated event details and notifies its parent', async () => {
        vi.mocked(eventService.update).mockResolvedValue(meetingEvent)
        const onUpdated = vi.fn()
        const user = userEvent.setup()

        render(<EditEvent event={meetingEvent} onUpdated={onUpdated}/>)
        await user.click(screen.getByRole('button', {name: 'Edit'}))

        await user.clear(screen.getByRole('textbox', {name: 'Event Name'}))
        await user.type(screen.getByRole('textbox', {name: 'Event Name'}), 'Updated book night')
        await user.click(screen.getByRole('button', {name: 'Save Changes'}))

        await waitFor(() => {
            expect(eventService.update).toHaveBeenCalledWith('event-1', {
                title: 'Updated book night',
                description: 'Discuss books',
                meetingDate: meetingEvent.meetingDate
            })
            expect(onUpdated).toHaveBeenCalledOnce()
        })
    })

    it('submits the editable poll end date and options', async () => {
        vi.mocked(eventService.update).mockResolvedValue(pollEvent)
        const user = userEvent.setup()

        render(<EditEvent event={pollEvent} onUpdated={vi.fn()}/>)
        await user.click(screen.getByRole('button', {name: 'Edit'}))
        await user.click(screen.getByRole('button', {name: 'Save Changes'}))

        await waitFor(() => {
            expect(eventService.update).toHaveBeenCalledWith('event-1', {
                title: 'Book night',
                description: 'Discuss books',
                poll: {
                    endsAt: pollEvent.poll?.endsAt,
                    options: [
                        {id: 'option-1', date: pollEvent.poll?.options[0].date},
                        {id: 'option-2', date: pollEvent.poll?.options[1].date}
                    ]
                }
            })
        })
    })

    it('does not show a date error for a blank added poll option and requires it before saving', async () => {
        const user = userEvent.setup()

        render(<EditEvent event={pollEvent} onUpdated={vi.fn()}/>)
        await user.click(screen.getByRole('button', {name: 'Edit'}))
        await user.click(screen.getByRole('button', {name: 'Add Option'}))

        expect(screen.queryByText('Poll options must be after the poll end date.')).not.toBeInTheDocument()
        expect(screen.getByRole('button', {name: 'Save Changes'})).toBeDisabled()
    })
})
