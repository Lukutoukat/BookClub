import { useEffect, useState } from 'react'
import { type DateRange } from 'react-day-picker'
import { useTranslation } from 'react-i18next'

import { Field, FieldContent, FieldGroup } from '@/components/ui/field'
import { SubSectionHeader } from './SubSectionHeader'
import { DateTimePicker } from './DateTimePicker'

type Props = {
	dateRange: DateRange | undefined
	setDateRange: (range: DateRange | undefined) => void
	children?: React.ReactNode
	allowPastDates?: boolean
}

type PhaseFieldProps = {
	title: string
	description: string
	timeLabel: string
	timeId: string
	saveLabel: string
	selectedDate: Date | undefined
	defaultMonth: Date
	timeValue: string
	onDateSelect: (date: Date | undefined) => void
	onTimeChange: (time: string) => void
	isDateDisabled: (date: Date) => boolean
}

const PhaseDateTimeField = ({
	title,
	description,
	timeLabel,
	timeId,
	saveLabel,
	selectedDate,
	defaultMonth,
	timeValue,
	onDateSelect,
	onTimeChange,
	isDateDisabled
}: PhaseFieldProps) => (
	<Field className="min-w-0">
		<div className="space-y-3 rounded-lg border border-border/70 bg-background/60 p-3 sm:p-4">
			<div>
				<p className="text-sm font-semibold text-foreground">{title}</p>
				<p className="mt-1 text-xs text-muted-foreground">{description}</p>
			</div>
			<FieldContent>
				<DateTimePicker
					id={`${timeId}-date`}
					title={title}
					selectedDate={selectedDate}
					defaultMonth={defaultMonth}
					timeValue={timeValue}
					timeId={timeId}
					timeLabel={timeLabel}
					saveLabel={saveLabel}
					onDateSelect={onDateSelect}
					onTimeChange={onTimeChange}
					isDateDisabled={isDateDisabled}
				/>
			</FieldContent>
		</div>
	</Field>
)

export const RangeCalendarComponent = ({ dateRange, setDateRange, children, allowPastDates = false }: Props) => {
	const formatTimeValue = (date: Date | undefined) => {
		if (!date) return '12:00'
		return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
	}

	const [startTime, setStartTime] = useState(() => formatTimeValue(dateRange?.from))
	const [endTime, setEndTime] = useState(() => formatTimeValue(dateRange?.to))
	const { t } = useTranslation('pages')

	useEffect(() => {
		if (dateRange?.from) setStartTime(formatTimeValue(dateRange.from))
		if (dateRange?.to) setEndTime(formatTimeValue(dateRange.to))
	}, [dateRange?.from, dateRange?.to])

	const applyTimeToDate = (date: Date, timeString: string): Date => {
		const newDate = new Date(date)
		const [hours, minutes, seconds] = timeString.split(':').map(Number)
		newDate.setHours(hours || 0, minutes || 0, seconds || 0, 0)
		return newDate
	}

	const handleSuggestionsDateSelect = (date: Date | undefined) => {
		if (!date) return
		const proposalEnd = applyTimeToDate(date, startTime)
		if (dateRange?.to && proposalEnd >= dateRange.to) return
		setDateRange({ from: proposalEnd, to: dateRange?.to })
	}

	const handleVotingDateSelect = (date: Date | undefined) => {
		if (!date) return
		const votingEnd = applyTimeToDate(date, endTime)
		if (dateRange?.from && votingEnd <= dateRange.from) return
		setDateRange({ from: dateRange?.from, to: votingEnd })
	}

	const handleStartTimeChange = (newTime: string) => {
		if (dateRange?.from) {
			const updatedFrom = applyTimeToDate(dateRange.from, newTime)
			if (dateRange.to && updatedFrom >= dateRange.to) return
			setStartTime(newTime)
			setDateRange({ ...dateRange, from: updatedFrom })
			return
		}
		setStartTime(newTime)
	}

	const handleEndTimeChange = (newTime: string) => {
		if (dateRange?.to) {
			const updatedTo = applyTimeToDate(dateRange.to, newTime)
			if (dateRange.from && updatedTo <= dateRange.from) return
			setEndTime(newTime)
			setDateRange({ ...dateRange, to: updatedTo })
			return
		}
		setEndTime(newTime)
	}

	const saveLabel = t('actions.save', { ns: 'common', defaultValue: 'Save' })
	const timeLabel = t('newCycleSettings.date.phaseEndTime')

	return (
		<div className="w-full max-w-full space-y-4">
			<SubSectionHeader
				title={t('club.cycle.calendar.title')}
			/>
			<FieldGroup className="grid gap-4 md:grid-cols-2">
				<PhaseDateTimeField
					title={t('newCycleSettings.date.suggestEndTitle')}
					description={t('newCycleSettings.date.suggestEndDescription')}
					timeLabel={timeLabel}
					timeId="time-from"
					saveLabel={saveLabel}
					selectedDate={dateRange?.from}
					defaultMonth={dateRange?.from ?? new Date()}
					timeValue={startTime}
					onDateSelect={handleSuggestionsDateSelect}
					onTimeChange={handleStartTimeChange}
					isDateDisabled={(date) =>
						(!allowPastDates && date < new Date(new Date().setHours(0, 0, 0, 0))) ||
						(dateRange?.to !== undefined && applyTimeToDate(date, startTime) >= dateRange.to)
					}
				/>

				<PhaseDateTimeField
					title={t('newCycleSettings.date.votingEndTitle')}
					description={t('newCycleSettings.date.votingEndDescription')}
					timeLabel={timeLabel}
					timeId="time-to"
					saveLabel={saveLabel}
					selectedDate={dateRange?.to}
					defaultMonth={dateRange?.to ?? dateRange?.from ?? new Date()}
					timeValue={endTime}
					onDateSelect={handleVotingDateSelect}
					onTimeChange={handleEndTimeChange}
					isDateDisabled={(date) =>
						(!allowPastDates && date < new Date(new Date().setHours(0, 0, 0, 0))) ||
						(dateRange?.from !== undefined && applyTimeToDate(date, endTime) <= dateRange.from)
					}
				/>
			</FieldGroup>
			{children}
		</div>
	)
}