import {describe, expect, it, vi, beforeEach, afterEach} from 'vitest'
import {fireEvent, render, screen, waitFor} from '@/utils/test-utils'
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

const dateAtOffset = (days: number) => {
    const date = new Date()
    date.setDate(date.getDate() + days)
    date.setHours(12, 0, 0, 0)
    return date
}

const dateButtonName = (date: Date) => {
    const day = date.getDate()
    const suffix = day % 10 === 1 && day !== 11 ? 'st'
        : day % 10 === 2 && day !== 12 ? 'nd'
            : day % 10 === 3 && day !== 13 ? 'rd' : 'th'
    const weekday = date.toLocaleDateString('en-US', {weekday: 'long'})
    const month = date.toLocaleDateString('en-US', {month: 'long'})
    return `${weekday}, ${month} ${day}${suffix}, ${date.getFullYear()}`
}

const selectDate = async (user: ReturnType<typeof userEvent.setup>, label: string, date: Date) => {
    await user.click(screen.getByRole('button', {name: label}))
    await user.click(screen.getByRole('button', {name: dateButtonName(date)}))
}

describe('EditEvent', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('matches the creation form placeholders and poll field order', async () => {
        const user = userEvent.setup()

        render(<EditEvent event={pollEvent} onUpdated={vi.fn()}/>)
        await user.click(screen.getByRole('button', {name: 'Edit'}))

        expect(screen.getByRole('textbox', {name: 'Event Name'}))
            .toHaveAttribute('placeholder', 'E.g. November Reading Circle')
        expect(screen.getByRole('textbox', {name: 'Event Description'}))
            .toHaveAttribute('placeholder', 'Event Description...')
        expect(
            screen.getByText('Poll Ends At').compareDocumentPosition(screen.getByText('Option 1'))
        ).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    })

    afterEach(() => {
        vi.restoreAllMocks()
    })

    it('submits updated event details and notifies its parent', async () => {
        vi.mocked(eventService.update).mockResolvedValue(meetingEvent)
        const onUpdated = vi.fn()
        const user = userEvent.setup()

        render(<EditEvent event={meetingEvent} onUpdated={onUpdated}/>)
        await user.click(screen.getByRole('button', {name: 'Edit'}))

        await user.clear(screen.getByRole('textbox', {name: 'Event Name'}))
        await user.type(screen.getByRole('textbox', {name: 'Event Name'}), 'Updated book night')
        await selectDate(user, 'Meeting Date', new Date(2099, 0, 25, 18))
        await user.click(screen.getByRole('combobox', {name: 'Hours'}))
        await user.click(screen.getByRole('option', {name: '19'}))
        await user.click(screen.getByRole('button', {name: 'Save Changes'}))

        await waitFor(() => {
            expect(eventService.update).toHaveBeenCalledWith('event-1', {
                title: 'Updated book night',
                description: 'Discuss books',
                meetingDate: new Date(2099, 0, 25, 19).toISOString()
            })
            expect(onUpdated).toHaveBeenCalledOnce()
        })
    })

    it('requires a date when editing a meeting that has no date yet', async () => {
        const undatedMeeting: Event = {
            ...meetingEvent,
            description: null,
            meetingDate: null
        }
        vi.mocked(eventService.update).mockResolvedValue(undatedMeeting)
        const user = userEvent.setup()

        render(<EditEvent event={undatedMeeting} onUpdated={vi.fn()}/>)
        await user.click(screen.getByRole('button', {name: 'Edit'}))
        expect(screen.getByRole('textbox', {name: 'Event Description'})).toHaveValue('')
        expect(screen.getByRole('button', {name: 'Save Changes'})).toBeDisabled()

        const meetingDate = new Date()
        meetingDate.setDate(meetingDate.getDate() + 2)
        meetingDate.setHours(12, 0, 0, 0)
        await selectDate(user, 'Meeting Date', meetingDate)
        expect(screen.getByRole('button', {name: 'Save Changes'})).toBeEnabled()
        await user.click(screen.getByRole('button', {name: 'Save Changes'}))

        await waitFor(() => {
            expect(eventService.update).toHaveBeenCalledWith('event-1', {
                title: 'Book night',
                description: null,
                meetingDate: meetingDate.toISOString()
            })
        })
    })

    it('disables past dates for meetings and polls, and dates before the poll end', async () => {
        const user = userEvent.setup()
        const undatedMeeting: Event = {...meetingEvent, meetingDate: null}

        const {unmount} = render(<EditEvent event={undatedMeeting} onUpdated={vi.fn()}/>)
        await user.click(screen.getByRole('button', {name: 'Edit'}))
        await user.click(screen.getByRole('button', {name: 'Meeting Date'}))
        expect(screen.getByRole('button', {name: dateButtonName(dateAtOffset(-1))})).toBeDisabled()
        unmount()

        const restrictedPoll: Event = {
            ...pollEvent,
            poll: {
                ...pollEvent.poll!,
                endsAt: dateAtOffset(2).toISOString(),
                options: [
                    {...pollEvent.poll!.options[0], date: dateAtOffset(3).toISOString()},
                    {...pollEvent.poll!.options[1], date: dateAtOffset(4).toISOString()}
                ]
            }
        }
        render(<EditEvent event={restrictedPoll} onUpdated={vi.fn()}/>)
        await user.click(screen.getByRole('button', {name: 'Edit'}))
        await user.click(screen.getByRole('button', {name: 'Option 1'}))
        expect(screen.getByRole('button', {name: dateButtonName(dateAtOffset(-1))})).toBeDisabled()
        expect(screen.getByRole('button', {name: dateButtonName(dateAtOffset(1))})).toBeDisabled()
    })

    it('disables past calendar days and rejects an existing past meeting date', async () => {
        const yesterday = dateAtOffset(-1)
        const user = userEvent.setup()

        render(<EditEvent event={{...meetingEvent, meetingDate: yesterday.toISOString()}} onUpdated={vi.fn()}/>)
        await user.click(screen.getByRole('button', {name: 'Edit'}))
        expect(screen.getByRole('button', {name: 'Save Changes'})).toBeDisabled()
        expect(screen.getByText('Meeting date must be in the future.')).toBeInTheDocument()

        await user.click(screen.getByRole('button', {name: 'Meeting Date'}))
        expect(screen.getByRole('button', {name: new RegExp(dateButtonName(yesterday))})).toBeDisabled()
        expect(eventService.update).not.toHaveBeenCalled()
    })

    it('requires a future time when the meeting is today', async () => {
        const today = dateAtOffset(0)
        vi.spyOn(Date, 'now').mockReturnValue(new Date(today).setHours(15, 30))
        const user = userEvent.setup()

        render(<EditEvent event={{...meetingEvent, meetingDate: today.toISOString()}} onUpdated={vi.fn()}/>)
        await user.click(screen.getByRole('button', {name: 'Edit'}))
        expect(screen.getByRole('button', {name: 'Save Changes'})).toBeDisabled()
        expect(screen.getByText('Meeting date must be in the future.')).toBeInTheDocument()

        await user.click(screen.getByRole('button', {name: 'Meeting Date'}))
        expect(screen.getByRole('button', {name: new RegExp(dateButtonName(today))})).toBeEnabled()
        await user.click(screen.getByRole('combobox', {name: 'Hours'}))
        await user.click(screen.getByRole('option', {name: '16'}))
        expect(screen.queryByText('Meeting date must be in the future.')).not.toBeInTheDocument()
        expect(screen.getByRole('button', {name: 'Save Changes'})).toBeEnabled()
    })

    it('does not save a meeting date that passes while the dialog is open', async () => {
        const today = dateAtOffset(0)
        const now = vi.spyOn(Date, 'now').mockReturnValue(new Date(today).setHours(11))
        const user = userEvent.setup()

        render(<EditEvent event={{...meetingEvent, meetingDate: today.toISOString()}} onUpdated={vi.fn()}/>)
        await user.click(screen.getByRole('button', {name: 'Edit'}))
        expect(screen.getByRole('button', {name: 'Save Changes'})).toBeEnabled()
        now.mockReturnValue(new Date(today).setHours(12))
        await user.click(screen.getByRole('button', {name: 'Save Changes'}))

        expect(screen.getAllByText('Meeting date must be in the future.')).toHaveLength(2)
        expect(screen.getByRole('button', {name: 'Save Changes'})).toBeDisabled()
        expect(eventService.update).not.toHaveBeenCalled()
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

    it('preserves the original seconds and milliseconds for unchanged poll options', async () => {
        const pollWithPreciseOptionDates: Event = {
            ...pollEvent,
            poll: {
                ...pollEvent.poll!,
                endsAt: '2099-01-19T18:00:21.456Z',
                options: [
                    {
                        ...pollEvent.poll!.options[0],
                        date: '2099-01-20T18:00:42.123Z'
                    },
                    {
                        ...pollEvent.poll!.options[1],
                        date: '2099-01-21T18:05:56.789Z'
                    }
                ]
            }
        }
        vi.mocked(eventService.update).mockResolvedValue(pollWithPreciseOptionDates)
        const user = userEvent.setup()

        render(<EditEvent event={pollWithPreciseOptionDates} onUpdated={vi.fn()}/>)
        await user.click(screen.getByRole('button', {name: 'Edit'}))
        await user.click(screen.getByRole('button', {name: 'Save Changes'}))

        await waitFor(() => {
            expect(eventService.update).toHaveBeenCalledWith('event-1', {
                title: 'Book night',
                description: 'Discuss books',
                poll: {
                    endsAt: '2099-01-19T18:00:21.456Z',
                    options: [
                        {id: 'option-1', date: '2099-01-20T18:00:42.123Z'},
                        {id: 'option-2', date: '2099-01-21T18:05:56.789Z'}
                    ]
                }
            })
        })
    })

    it('shows a required error for a blank added poll option and requires it before saving', async () => {
        const user = userEvent.setup()

        render(<EditEvent event={pollEvent} onUpdated={vi.fn()}/>)
        await user.click(screen.getByRole('button', {name: 'Edit'}))
        await user.click(screen.getByRole('button', {name: 'Add Option'}))

        expect(screen.getByText('Select a date and time for this poll option.'))
            .toHaveClass('text-dangerous')
        expect(screen.queryByText('Poll options must be after the poll end date.')).not.toBeInTheDocument()
        expect(screen.getByRole('button', {name: 'Save Changes'})).toBeDisabled()
    })

    it('requires poll options to be after the poll end date', async () => {
        const user = userEvent.setup()

        render(<EditEvent event={pollEvent} onUpdated={vi.fn()}/>)
        await user.click(screen.getByRole('button', {name: 'Edit'}))

        const saveButton = screen.getByRole('button', {name: 'Save Changes'})
        const titleInput = screen.getByRole('textbox', {name: 'Event Name'})
        await user.clear(titleInput)
        expect(saveButton).toBeDisabled()
        await user.type(titleInput, 'Book night')

        await selectDate(user, 'Poll Ends At', new Date(2099, 0, 21, 12))
        expect(saveButton).toBeDisabled()

        expect(screen.getByText('Poll options must be after the poll end date.')).toBeInTheDocument()
        expect(screen.getByText('Event Name')).toHaveClass('after:text-dangerous')
        expect(screen.getByText('Option 1')).toHaveClass('after:text-dangerous')
        expect(screen.getByText('Poll Ends At')).toHaveClass('after:text-dangerous')
        expect(screen.getByText('Poll options must be after the poll end date.'))
            .toHaveClass('text-dangerous')
        expect(saveButton).toBeDisabled()
    })

    it('rejects duplicate poll option dates', async () => {
        const user = userEvent.setup()

        render(<EditEvent event={pollEvent} onUpdated={vi.fn()}/>)
        await user.click(screen.getByRole('button', {name: 'Edit'}))
        await selectDate(user, 'Option 1', new Date(2099, 0, 21, 12))

        expect(screen.getByText('Poll options must be after the poll end date.')).toBeInTheDocument()
        expect(screen.getByRole('button', {name: 'Save Changes'})).toBeDisabled()
        expect(eventService.update).not.toHaveBeenCalled()
    })

    it('requires the edited poll end to remain in the future', async () => {
        const editablePoll: Event = {
            ...pollEvent,
            poll: {
                ...pollEvent.poll!,
                endsAt: dateAtOffset(3).toISOString()
            }
        }
        const user = userEvent.setup()

        render(<EditEvent event={editablePoll} onUpdated={vi.fn()}/>)
        await user.click(screen.getByRole('button', {name: 'Edit'}))
        const yesterday = dateAtOffset(-1)
        await user.click(screen.getByRole('button', {name: 'Poll Ends At'}))

        expect(screen.getByRole('button', {name: dateButtonName(yesterday)})).toBeDisabled()
        expect(eventService.update).not.toHaveBeenCalled()
    })

    it('submits changed poll end and option times while preserving unchanged option timestamps', async () => {
        vi.mocked(eventService.update).mockResolvedValue(pollEvent)
        const user = userEvent.setup()

        render(<EditEvent event={pollEvent} onUpdated={vi.fn()}/>)
        await user.click(screen.getByRole('button', {name: 'Edit'}))

        const changedPollEnd = new Date(2099, 0, 18, 15)
        await selectDate(user, 'Poll Ends At', changedPollEnd)
        await user.click(screen.getByRole('combobox', {name: 'Hours'}))
        await user.click(screen.getByRole('option', {name: '15'}))

        const changedOption = new Date(2099, 0, 22, 14)
        await selectDate(user, 'Option 1', changedOption)
        await user.click(screen.getByRole('combobox', {name: 'Hours'}))
        await user.click(screen.getByRole('option', {name: '14'}))
        await user.click(screen.getByRole('button', {name: 'Save Changes'}))

        await waitFor(() => {
            expect(eventService.update).toHaveBeenCalledWith('event-1', {
                title: 'Book night',
                description: 'Discuss books',
                poll: {
                    endsAt: changedPollEnd.toISOString(),
                    options: [
                        {id: 'option-1', date: changedOption.toISOString()},
                        {id: 'option-2', date: pollEvent.poll?.options[1].date}
                    ]
                }
            })
        })
    })

    it('adds and removes poll options and submits new options without IDs', async () => {
        vi.mocked(eventService.update).mockResolvedValue(pollEvent)
        const user = userEvent.setup()

        render(<EditEvent event={pollEvent} onUpdated={vi.fn()}/>)
        await user.click(screen.getByRole('button', {name: 'Edit'}))
        await user.click(screen.getByRole('button', {name: 'Add Option'}))
        const thirdOptionPicker = screen.getByRole('button', {name: 'Option 3'})
        expect(thirdOptionPicker.parentElement).toHaveClass('min-w-0', 'flex-1')
        expect(screen.getAllByRole('button', {name: 'Remove Option'})[0]).toHaveClass('shrink-0')

        const removeButtons = screen.getAllByRole('button', {name: 'Remove Option'})
        await user.click(removeButtons[removeButtons.length - 1])
        expect(screen.queryByLabelText('Option 3')).not.toBeInTheDocument()
        await user.click(screen.getByRole('button', {name: 'Add Option'}))
        await selectDate(user, 'Option 3', new Date(2099, 0, 22, 12))
        await user.clear(screen.getByRole('textbox', {name: 'Event Description'}))
        await user.click(screen.getByRole('button', {name: 'Save Changes'}))

        await waitFor(() => {
            expect(eventService.update).toHaveBeenCalledWith('event-1', {
                title: 'Book night',
                description: null,
                poll: {
                    endsAt: new Date('2099-01-19T18:00:00.000Z').toISOString(),
                    options: [
                        {id: 'option-1', date: new Date('2099-01-20T18:00:00.000Z').toISOString()},
                        {id: 'option-2', date: new Date('2099-01-21T18:00:00.000Z').toISOString()},
                        {date: new Date(2099, 0, 22, 12).toISOString()}
                    ]
                }
            })
        })
    })

    it('updates details on a finished poll without changing the poll and shows update errors', async () => {
        const finishedPollEvent: Event = {
            ...pollEvent,
            poll: {
                ...pollEvent.poll!,
                endsAt: '2020-01-19T18:00:00.000Z'
            }
        }
        vi.mocked(eventService.update).mockRejectedValue(new Error('Update failed'))
        const user = userEvent.setup()

        render(<EditEvent event={finishedPollEvent} onUpdated={vi.fn()}/>)
        await user.click(screen.getByRole('button', {name: 'Edit'}))
        expect(screen.queryByLabelText('Poll Ends At')).not.toBeInTheDocument()

        await user.clear(screen.getByRole('textbox', {name: 'Event Name'}))
        await user.type(screen.getByRole('textbox', {name: 'Event Name'}), 'Updated poll title')
        await user.click(screen.getByRole('button', {name: 'Save Changes'}))

        expect(await screen.findByText('Update failed')).toBeInTheDocument()
        expect(eventService.update).toHaveBeenCalledWith('event-1', {
            title: 'Updated poll title',
            description: 'Discuss books'
        })
    })

    it('resets unsaved meeting edits when the dialog is reopened', async () => {
        const user = userEvent.setup()

        render(<EditEvent event={meetingEvent} onUpdated={vi.fn()}/>)
        await user.click(screen.getByRole('button', {name: 'Edit'}))
        const titleInput = screen.getByRole('textbox', {name: 'Event Name'})
        await user.clear(titleInput)
        await user.type(titleInput, 'Unsaved title')
        await user.click(screen.getByRole('button', {name: 'Cancel'}))

        await user.click(screen.getByRole('button', {name: 'Edit'}))
        expect(screen.getByRole('textbox', {name: 'Event Name'})).toHaveValue('Book night')
    })
})
