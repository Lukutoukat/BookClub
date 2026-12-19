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

    it('disables creation until the meeting date is selected', () => {
        render(<CreateEvent bookclubId="club-1" onCreated={vi.fn()}/>)

        fireEvent.change(screen.getByLabelText('Event Name'), {target: {value: 'Book night'}})

        expect(screen.getByRole('button', {name: 'Create Event'})).toBeDisabled()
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