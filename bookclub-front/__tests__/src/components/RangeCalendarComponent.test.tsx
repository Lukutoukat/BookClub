import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { RangeCalendarComponent } from '@/components/RangeCalendarComponent'
import type { DateRange } from 'react-day-picker'

vi.mock('@/components/ui/calendar', () => ({
	Calendar: ({
		onSelect,
		selected,
		disabled
	}: {
		onSelect: (date: Date | undefined) => void
		selected?: Date
		disabled?: (date: Date) => boolean
	}) => {
		const march10 = new Date('2030-03-10T12:00:00')
		const pastDate = new Date('2020-03-10T12:00:00')
		return (
			<div role="dialog" aria-label="Date calendar">
				<button type="button" onClick={() => onSelect(march10)}>
					Choose March 10
				</button>
				<button type="button" onClick={() => onSelect(pastDate)}>
					Choose past date
				</button>
				<button type="button" onClick={() => onSelect(undefined)}>
					Choose no date
				</button>
				<span data-testid="past-date-disabled">{String(disabled?.(pastDate) ?? false)}</span>
				<span data-testid="march-date-disabled">{String(disabled?.(march10) ?? false)}</span>
				{selected && <span>{selected.toDateString()}</span>}
			</div>
		)
	}
}))

vi.mock('@/components/TimePicker', () => ({
	TimePicker: ({
		id,
		value,
		onChange,
		disabled,
		onDropdownOpenChange
	}: {
		id: string
		value: string
		onChange: (time: string) => void
		disabled?: boolean
		onDropdownOpenChange: (open: boolean) => void
	}) => (
		<>
			<input aria-label={id} value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)} />
			<button type="button" onClick={() => onDropdownOpenChange(true)}>Open time options</button>
		</>
	)
}))

const renderRangeEditor = (range: DateRange | undefined, setDateRange = vi.fn()) =>
	render(
		<RangeCalendarComponent dateRange={range} setDateRange={setDateRange}>
			<button type="button">Create cycle</button>
		</RangeCalendarComponent>
	)

const renderRangeEditorAllowingPastDates = (range: DateRange | undefined, setDateRange = vi.fn()) =>
	render(
		<RangeCalendarComponent dateRange={range} setDateRange={setDateRange} allowPastDates>
			<button type="button">Save cycle</button>
		</RangeCalendarComponent>
	)

describe('RangeCalendarComponent', () => {
	it('opens a single-date calendar from the suggestions end box', () => {
		const setDateRange = vi.fn()
		renderRangeEditor(
			{ from: new Date('2030-03-05T12:00:00'), to: new Date('2030-03-20T12:00:00') },
			setDateRange
		)

		fireEvent.click(screen.getByRole('button', { name: /suggestion phase ends/i }))
		fireEvent.click(screen.getByRole('button', { name: /choose march 10/i }))

		expect(setDateRange).toHaveBeenCalledWith({
			from: new Date('2030-03-10T12:00:00'),
			to: new Date('2030-03-20T12:00:00')
		})
	})

	it('selects a valid date from the voting end box', () => {
		const setDateRange = vi.fn()
		renderRangeEditor(
			{ from: new Date('2030-03-05T12:00:00'), to: new Date('2030-03-20T12:00:00') },
			setDateRange
		)

		fireEvent.click(screen.getByRole('button', { name: /voting phase ends/i }))
		fireEvent.click(screen.getByRole('button', { name: /choose march 10/i }))

		expect(setDateRange).toHaveBeenCalledWith({
			from: new Date('2030-03-05T12:00:00'),
			to: new Date('2030-03-10T12:00:00')
		})
	})

	it('keeps empty dates unchanged and displays date placeholders', async () => {
		const user = userEvent.setup()
		const setDateRange = vi.fn()
		renderRangeEditor(undefined, setDateRange)

		expect(screen.getAllByText('Choose date and time')).toHaveLength(2)
		await user.click(screen.getByRole('button', { name: /suggestion phase ends/i }))
		await user.click(screen.getByRole('button', { name: /choose no date/i }))
		expect(setDateRange).not.toHaveBeenCalled()
		await user.keyboard('{Escape}')
		await user.click(screen.getByRole('button', { name: /voting phase ends/i }))
		await user.click(screen.getByRole('button', { name: /choose no date/i }))
		expect(setDateRange).not.toHaveBeenCalled()
		await user.keyboard('{Escape}')
		await user.click(screen.getByRole('button', { name: /suggestion phase ends/i }))
		await user.click(screen.getByRole('button', { name: /choose march 10/i }))
		expect(setDateRange).toHaveBeenCalledWith({
			from: new Date('2030-03-10T12:00:00'),
			to: undefined
		})
	})

	it('rejects dates outside the allowed range', async () => {
		const user = userEvent.setup()
		const setDateRange = vi.fn()
		renderRangeEditor(
			{ from: new Date('2030-03-05T12:00:00'), to: new Date('2030-03-10T12:00:00') },
			setDateRange
		)

		await user.click(screen.getByRole('button', { name: /suggestion phase ends/i }))
		expect(screen.getByTestId('past-date-disabled').textContent).toBe('true')
		expect(screen.getByTestId('march-date-disabled').textContent).toBe('true')
		await user.click(screen.getByRole('button', { name: /choose march 10/i }))
		expect(setDateRange).not.toHaveBeenCalled()

		await user.click(screen.getByRole('button', { name: /voting phase ends/i }))
		expect(screen.getByTestId('march-date-disabled').textContent).toBe('false')
	})

	it('allows past dates when editing an existing cycle', async () => {
		const user = userEvent.setup()
		renderRangeEditorAllowingPastDates(
			{ from: new Date('2030-03-05T12:00:00'), to: new Date('2030-03-20T12:00:00') }
		)

		await user.click(screen.getByRole('button', { name: /suggestion phase ends/i }))
		expect(screen.getByTestId('past-date-disabled').textContent).toBe('false')
	})

	it('rejects a voting end date before the suggestion phase ends', async () => {
		const user = userEvent.setup()
		const setDateRange = vi.fn()
		renderRangeEditor(
			{ from: new Date('2030-03-15T12:00:00'), to: new Date('2030-03-20T12:00:00') },
			setDateRange
		)

		await user.click(screen.getByRole('button', { name: /voting phase ends/i }))
		expect(screen.getByTestId('march-date-disabled').textContent).toBe('true')
		await user.click(screen.getByRole('button', { name: /choose march 10/i }))
		expect(setDateRange).not.toHaveBeenCalled()
	})

	it('updates start and end times while preserving range ordering', async () => {
		const user = userEvent.setup()
		const setDateRange = vi.fn()
		renderRangeEditor(
			{ from: new Date('2030-03-10T12:00:00'), to: new Date('2030-03-10T18:00:00') },
			setDateRange
		)

		await user.click(screen.getByRole('button', { name: /suggestion phase ends/i }))
		fireEvent.change(screen.getByRole('textbox', { name: 'time-from' }), {
			target: { value: '10:00' }
		})
		expect(setDateRange).toHaveBeenLastCalledWith({
			from: new Date('2030-03-10T10:00:00'),
			to: new Date('2030-03-10T18:00:00')
		})
		fireEvent.change(screen.getByRole('textbox', { name: 'time-from' }), {
			target: { value: '00:00' }
		})
		expect(setDateRange).toHaveBeenLastCalledWith({
			from: new Date('2030-03-10T00:00:00'),
			to: new Date('2030-03-10T18:00:00')
		})

		fireEvent.change(screen.getByRole('textbox', { name: 'time-from' }), {
			target: { value: '20:00' }
		})
		expect(setDateRange).toHaveBeenCalledTimes(2)

		await user.click(screen.getByRole('button', { name: 'Save', exact: true }))
		await user.click(screen.getByRole('button', { name: /voting phase ends/i }))
		fireEvent.change(screen.getByRole('textbox', { name: 'time-to' }), {
			target: { value: '19:00' }
		})
		expect(setDateRange).toHaveBeenLastCalledWith({
			from: new Date('2030-03-10T12:00:00'),
			to: new Date('2030-03-10T19:00:00')
		})
	})

	it('rejects an end time that is not later than the start time', async () => {
		const setDateRange = vi.fn()
		renderRangeEditor(
			{ from: new Date('2030-03-10T12:00:00'), to: new Date('2030-03-10T18:00:00') },
			setDateRange
		)

		await userEvent.click(screen.getByRole('button', { name: /voting phase ends/i }))
		fireEvent.change(screen.getByRole('textbox', { name: 'time-to' }), {
			target: { value: '11:00' }
		})
		expect(setDateRange).not.toHaveBeenCalled()
	})

	it('keeps time selection disabled until a date is selected', async () => {
		const user = userEvent.setup()
		const setDateRange = vi.fn()
		renderRangeEditor(undefined, setDateRange)

		await user.click(screen.getByRole('button', { name: /suggestion phase ends/i }))
		expect(screen.getByRole('textbox', { name: 'time-from' })).toBeDisabled()
		await user.click(screen.getByRole('button', { name: 'Save', exact: true }))
		await user.click(screen.getByRole('button', { name: /voting phase ends/i }))
		expect(screen.getByRole('textbox', { name: 'time-to' })).toBeDisabled()
		expect(setDateRange).not.toHaveBeenCalled()
	})

	it('keeps entered times when dates have not been selected yet', async () => {
		const setDateRange = vi.fn()
		renderRangeEditor(undefined, setDateRange)

		fireEvent.click(screen.getByRole('button', { name: /suggestion phase ends/i }))
		fireEvent.change(screen.getByRole('textbox', { name: 'time-from' }), {
			target: { value: '09:30' }
		})
		fireEvent.click(screen.getByRole('button', { name: /choose march 10/i }))

		expect(setDateRange).toHaveBeenCalledWith({
			from: new Date('2030-03-10T09:30:00'),
			to: undefined
		})
	})

	it('updates local end time before the voting date is selected', async () => {
		const setDateRange = vi.fn()
		renderRangeEditor(undefined, setDateRange)

		fireEvent.click(screen.getByRole('button', { name: /voting phase ends/i }))
		fireEvent.change(screen.getByRole('textbox', { name: 'time-to' }), {
			target: { value: '17:45' }
		})
		fireEvent.click(screen.getByRole('button', { name: /choose march 10/i }))

		expect(setDateRange).toHaveBeenCalledWith({
			from: undefined,
			to: new Date('2030-03-10T17:45:00')
		})
	})

	it('synchronizes time inputs when the date range changes externally', async () => {
		const user = userEvent.setup()
		const initialRange = {
			from: new Date('2030-03-10T12:00:00'),
			to: new Date('2030-03-20T18:00:00')
		}
		const { rerender } = render(
			<RangeCalendarComponent dateRange={initialRange} setDateRange={vi.fn()} />
		)

		await user.click(screen.getByRole('button', { name: /suggestion phase ends/i }))
		rerender(
			<RangeCalendarComponent
				dateRange={{
					from: new Date('2030-03-11T08:15:00'),
					to: new Date('2030-03-21T19:30:00')
				}}
				setDateRange={vi.fn()}
			/>
		)

		expect(screen.getByRole('textbox', { name: 'time-from' })).toHaveValue('08:15')
		await user.click(screen.getByRole('button', { name: 'Save', exact: true }))
		await user.click(screen.getByRole('button', { name: /voting phase ends/i }))
		expect(screen.getByRole('textbox', { name: 'time-to' })).toHaveValue('19:30')
	})

	it('does not close the calendar while time options are open', async () => {
		const user = userEvent.setup()
		renderRangeEditor({
			from: new Date('2030-03-10T12:00:00'),
			to: new Date('2030-03-20T18:00:00')
		})

		await user.click(screen.getByRole('button', { name: /suggestion phase ends/i }))
		await user.click(screen.getByRole('button', { name: 'Open time options' }))
		await user.keyboard('{Escape}')

		expect(screen.getByRole('dialog', { name: 'Date calendar' })).toBeInTheDocument()
	})
})
