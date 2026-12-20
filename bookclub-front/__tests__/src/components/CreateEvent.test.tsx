import {describe, expect, it, vi, beforeEach} from 'vitest'
import {fireEvent, render, screen, waitFor} from '@/utils/test-utils'
import userEvent from '@testing-library/user-event'
import eventService from '@/services/events'
import CreateEvent from '@/components/CreateEvent'

vi.mock('@/services/events')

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
    await user.click(screen.getByRole('button', {name: new RegExp(dateButtonName(date))}))
}

describe('CreateEvent', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        vi.mocked(eventService.create).mockResolvedValue({} as any)
    })

    it('creates a meeting event with trimmed values and resets the form', async () => {
        const user = userEvent.setup()
        const meetingDate = dateAtOffset(2)
        const onCreated = vi.fn()
        render(<CreateEvent bookclubId="club-1" onCreated={onCreated}/>)

        expect(screen.getByText('Event Name')).toHaveClass('after:text-dangerous')
        expect(screen.getByText('Meeting Date')).toHaveClass('after:text-dangerous')
        fireEvent.change(screen.getByLabelText('Event Name'), {target: {value: '  Book night  '}})
        fireEvent.change(screen.getByLabelText('Event Description'), {target: {value: '  Discuss books  '}})
        await selectDate(user, 'Meeting Date', meetingDate)

        await screen.findByRole('button', {name: 'Create Event'})
        fireEvent.click(screen.getByRole('button', {name: 'Create Event'}))

        await waitFor(() => {
            expect(eventService.create).toHaveBeenCalledWith({
                bookclub_id: 'club-1',
                title: 'Book night',
                description: 'Discuss books',
                meetingDate: meetingDate.toISOString()
            })
            expect(onCreated).toHaveBeenCalledTimes(1)
        })
        expect(screen.getByLabelText('Event Name')).toHaveValue('')
    })

    it('creates a date poll with all selected options', async () => {
        const user = userEvent.setup()
        const pollEnd = dateAtOffset(2)
        const firstOption = dateAtOffset(4)
        const secondOption = dateAtOffset(5)
        render(<CreateEvent bookclubId="club-1" onCreated={vi.fn()}/>)

        fireEvent.change(screen.getByLabelText('Event Name'), {target: {value: '  Poll night  '}})
        fireEvent.click(screen.getByLabelText('Create Date Poll'))
        expect(screen.getAllByText('Select a date and time for this poll option.')).toHaveLength(2)
        expect(screen.getByText('Select when the poll should end.')).toBeInTheDocument()
        await selectDate(user, 'Option 1', firstOption)
        await selectDate(user, 'Option 2', secondOption)
        await selectDate(user, 'Poll Ends At', pollEnd)
        expect(screen.queryByText('Select a date and time for this poll option.')).not.toBeInTheDocument()
        expect(screen.queryByText('Select when the poll should end.')).not.toBeInTheDocument()

        fireEvent.click(screen.getByRole('button', {name: 'Create Event'}))

        await waitFor(() => expect(eventService.create).toHaveBeenCalledWith({
            bookclub_id: 'club-1',
            title: 'Poll night',
            description: undefined,
            poll: {
                endsAt: pollEnd.toISOString(),
                dates: [
                    firstOption.toISOString(),
                    secondOption.toISOString()
                ]
            }
        }))
    })

    it('adds and removes poll options, changes an option time, and resets after creating', async () => {
        const user = userEvent.setup()
        const pollEnd = dateAtOffset(2)
        const firstOption = dateAtOffset(3)
        const secondOption = dateAtOffset(4)
        const thirdOption = dateAtOffset(5)
        render(<CreateEvent bookclubId="club-1" onCreated={vi.fn()}/>)

        await user.type(screen.getByLabelText('Event Name'), 'Poll with extra options')
        await user.click(screen.getByLabelText('Create Date Poll'))
        await selectDate(user, 'Poll Ends At', pollEnd)
        await selectDate(user, 'Option 1', firstOption)
        await selectDate(user, 'Option 2', secondOption)

        await user.click(screen.getByRole('button', {name: 'Add Option'}))
        const thirdOptionPicker = screen.getByRole('button', {name: 'Option 3'})
        const thirdOptionRow = thirdOptionPicker.parentElement
        expect(thirdOptionRow).toHaveClass('min-w-0', 'flex-1')
        expect(screen.getAllByRole('button', {name: 'Remove Option'})[0]).toHaveClass('shrink-0')

        await selectDate(user, 'Option 3', thirdOption)
        await user.click(screen.getByRole('combobox', {name: 'Hours'}))
        await user.click(screen.getByRole('option', {name: '14'}))

        await user.click(screen.getByRole('button', {name: 'Add Option'}))
        expect(screen.getByLabelText('Option 4')).toBeInTheDocument()
        const removeButtons = screen.getAllByRole('button', {name: 'Remove Option'})
        await user.click(removeButtons[removeButtons.length - 1])
        expect(screen.queryByLabelText('Option 4')).not.toBeInTheDocument()

        await user.click(screen.getByRole('button', {name: 'Create Event'}))

        await waitFor(() => {
            expect(eventService.create).toHaveBeenCalledWith({
                bookclub_id: 'club-1',
                title: 'Poll with extra options',
                description: undefined,
                poll: {
                    endsAt: pollEnd.toISOString(),
                    dates: [
                        firstOption.toISOString(),
                        secondOption.toISOString(),
                        new Date(thirdOption.getFullYear(), thirdOption.getMonth(), thirdOption.getDate(), 14).toISOString()
                    ]
                }
            })
        })
        expect(screen.getByLabelText('Event Name')).toHaveValue('')
        expect(screen.getByLabelText('Create Date Poll')).not.toBeChecked()
        expect(screen.getByRole('button', {name: 'Meeting Date'})).toBeInTheDocument()
    }, 15000)

    it('reports create failures without resetting the form', async () => {
        const user = userEvent.setup()
        const meetingDate = dateAtOffset(2)
        vi.mocked(eventService.create).mockRejectedValue(new Error('Create failed'))
        render(<CreateEvent bookclubId="club-1" onCreated={vi.fn()}/>)

        await user.type(screen.getByLabelText('Event Name'), 'Book night')
        await selectDate(user, 'Meeting Date', meetingDate)
        await user.click(screen.getByRole('button', {name: 'Create Event'}))

        expect(await screen.findByText('Create failed')).toBeInTheDocument()
        expect(screen.getByLabelText('Event Name')).toHaveValue('Book night')
        expect(screen.getByRole('button', {name: 'Meeting Date'})).toHaveTextContent(
            meetingDate.toLocaleDateString('en-US')
        )
    })

    it('rejects poll options that are not later than the poll end', async () => {
        const user = userEvent.setup()
        const pollEnd = dateAtOffset(3)
        render(<CreateEvent bookclubId="club-1" onCreated={vi.fn()}/>)

        await user.type(screen.getByLabelText('Event Name'), 'Invalid poll')
        await user.click(screen.getByLabelText('Create Date Poll'))
        await selectDate(user, 'Poll Ends At', pollEnd)
        await selectDate(user, 'Option 1', pollEnd)
        await selectDate(user, 'Option 2', dateAtOffset(4))

        expect(screen.getByText('Poll options must be after the poll end date.')).toHaveClass('text-dangerous')
        expect(screen.getByRole('button', {name: 'Create Event'})).toBeDisabled()
    })

    it('disables creation until the meeting date is selected', () => {
        render(<CreateEvent bookclubId="club-1" onCreated={vi.fn()}/>)

        fireEvent.change(screen.getByLabelText('Event Name'), {target: {value: 'Book night'}})

        expect(screen.getByRole('button', {name: 'Create Event'})).toBeDisabled()
    })

    it('rejects a meeting date that expires before submission', async () => {
        const user = userEvent.setup()
        const meetingDate = dateAtOffset(2)
        const onCreated = vi.fn()
        render(<CreateEvent bookclubId="club-1" onCreated={onCreated}/>)

        fireEvent.change(screen.getByLabelText('Event Name'), {target: {value: 'Book night'}})
        await selectDate(user, 'Meeting Date', meetingDate)
        const createButton = screen.getByRole('button', {name: 'Create Event'})
        expect(createButton).toBeEnabled()

        const now = vi.spyOn(Date, 'now').mockReturnValue(meetingDate.getTime())
        try {
            fireEvent.click(createButton)
            expect(eventService.create).not.toHaveBeenCalled()
            expect(onCreated).not.toHaveBeenCalled()
            expect(screen.getAllByText('Meeting date must be in the future.')).toHaveLength(2)
            expect(screen.getByLabelText('Event Name')).toHaveValue('Book night')
        } finally {
            now.mockRestore()
        }
    })

    it('rejects a poll whose deadline expires before submission', async () => {
        const user = userEvent.setup()
        const pollEnd = dateAtOffset(2)
        const onCreated = vi.fn()
        render(<CreateEvent bookclubId="club-1" onCreated={onCreated}/>)

        fireEvent.change(screen.getByLabelText('Event Name'), {target: {value: 'Poll night'}})
        fireEvent.click(screen.getByLabelText('Create Date Poll'))
        await selectDate(user, 'Poll Ends At', pollEnd)
        await selectDate(user, 'Option 1', dateAtOffset(3))
        await selectDate(user, 'Option 2', dateAtOffset(4))
        const createButton = screen.getByRole('button', {name: 'Create Event'})
        expect(createButton).toBeEnabled()

        const now = vi.spyOn(Date, 'now').mockReturnValue(pollEnd.getTime())
        try {
            fireEvent.click(createButton)
            expect(eventService.create).not.toHaveBeenCalled()
            expect(onCreated).not.toHaveBeenCalled()
            expect(screen.getAllByText('Poll end date must be in the future.')).toHaveLength(2)
            expect(screen.getByLabelText('Event Name')).toHaveValue('Poll night')
        } finally {
            now.mockRestore()
        }
    })

    it('disables past meeting dates and warns when the selected meeting time is past', async () => {
        const user = userEvent.setup()
        const today = new Date()
        const yesterday = dateAtOffset(-1)
        render(<CreateEvent bookclubId="club-1" onCreated={vi.fn()}/>)

        fireEvent.change(screen.getByLabelText('Event Name'), {target: {value: 'Book night'}})
        await user.click(screen.getByRole('button', {name: 'Meeting Date'}))

        expect(screen.getByRole('button', {name: dateButtonName(yesterday)})).toBeDisabled()
        await user.click(screen.getByRole('button', {name: new RegExp(dateButtonName(today))}))
        await user.click(screen.getByRole('combobox', {name: 'Hours'}))
        await user.click(screen.getByRole('option', {name: '00'}))

        expect(screen.getByText('Meeting date must be in the future.')).toHaveClass('text-dangerous')
        expect(screen.getByRole('button', {name: 'Create Event'})).toBeDisabled()
    })

    it('shows poll date validation messages', async () => {
        const user = userEvent.setup()
        const pollEnd = dateAtOffset(0)
        render(<CreateEvent bookclubId="club-1" onCreated={vi.fn()}/>)

        fireEvent.change(screen.getByLabelText('Event Name'), {target: {value: 'Poll night'}})
        fireEvent.click(screen.getByLabelText('Create Date Poll'))
        await selectDate(user, 'Option 1', dateAtOffset(1))
        await selectDate(user, 'Option 2', dateAtOffset(2))
        await selectDate(user, 'Poll Ends At', pollEnd)
        await user.click(screen.getByRole('combobox', {name: 'Hours'}))
        await user.click(screen.getByRole('option', {name: '00'}))

        expect(screen.getByText('Option 1')).toHaveClass('after:text-dangerous')
        expect(screen.getByText('Poll Ends At')).toHaveClass('after:text-dangerous')
        expect(screen.getByText('Poll end date must be in the future.')).toHaveClass('text-dangerous')
        expect(screen.getByRole('button', {name: 'Create Event'})).toBeDisabled()
    })

    it('shows a required poll end error when poll voting is enabled without a date', () => {
        render(<CreateEvent bookclubId="club-1" onCreated={vi.fn()}/>)

        fireEvent.change(screen.getByLabelText('Event Name'), {target: {value: 'Poll night'}})
        fireEvent.click(screen.getByLabelText('Create Date Poll'))

        expect(screen.getByText('Select when the poll should end.')).toHaveClass('text-dangerous')
        expect(screen.getAllByText('Select a date and time for this poll option.')).toHaveLength(2)
        expect(screen.getByRole('button', {name: 'Create Event'})).toBeDisabled()
    })

    it('disables past dates in poll option and poll end calendars', async () => {
        const user = userEvent.setup()
        const yesterday = dateAtOffset(-1)
        render(<CreateEvent bookclubId="club-1" onCreated={vi.fn()}/>)

        fireEvent.change(screen.getByLabelText('Event Name'), {target: {value: 'Poll night'}})
        fireEvent.click(screen.getByLabelText('Create Date Poll'))

        await user.click(screen.getByRole('button', {name: 'Option 1'}))
        expect(screen.getByRole('button', {name: dateButtonName(yesterday)})).toBeDisabled()
        await user.click(screen.getByRole('button', {name: 'Poll Ends At'}))
        expect(screen.getByRole('button', {name: dateButtonName(yesterday)})).toBeDisabled()
    })

    it('places poll end before options and disables poll option dates before poll end', async () => {
        const user = userEvent.setup()
        const pollEnd = dateAtOffset(4)
        const dayBeforePollEnd = dateAtOffset(3)
        render(<CreateEvent bookclubId="club-1" onCreated={vi.fn()}/>)

        fireEvent.change(screen.getByLabelText('Event Name'), {target: {value: 'Poll night'}})
        fireEvent.click(screen.getByLabelText('Create Date Poll'))
        await selectDate(user, 'Poll Ends At', pollEnd)

        const pollEndPicker = screen.getByRole('button', {name: 'Poll Ends At'})
        const firstOptionPicker = screen.getByRole('button', {name: 'Option 1'})
        expect(pollEndPicker.compareDocumentPosition(firstOptionPicker) & Node.DOCUMENT_POSITION_FOLLOWING)
            .toBeTruthy()

        await user.click(firstOptionPicker)
        expect(screen.getByRole('button', {name: dateButtonName(dayBeforePollEnd)})).toBeDisabled()
        expect(screen.getByRole('button', {name: dateButtonName(pollEnd)})).toBeEnabled()
    })
})