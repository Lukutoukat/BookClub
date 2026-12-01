import { useEffect, useState } from 'react'
import { CalendarIcon } from 'lucide-react'
import { type DateRange } from 'react-day-picker'
import { enUS, fi, sv } from 'react-day-picker/locale'
import { useTranslation } from 'react-i18next'

import { Calendar } from '@/components/ui/calendar'
import { Field, FieldContent, FieldGroup } from '@/components/ui/field'
import { Button } from '@/components/ui/button'
import { InputField } from '@/components/ui/input-field'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { SubSectionHeader } from './SubSectionHeader'
import { TimePicker } from './TimePicker'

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
	open: boolean
	onOpenChange: (open: boolean) => void
	onClose: () => void
	isTimeSelectOpen: boolean
	onTimeDropdownOpenChange: (open: boolean) => void
	selectedDate: Date | undefined
	defaultMonth: Date
	formattedValue: string
	timeValue: string
	onDateSelect: (date: Date | undefined) => void
	onTimeChange: (time: string) => void
	isDateDisabled: (date: Date) => boolean
	calendarLocale: typeof enUS
}

const PhaseDateTimeField = ({
	title,
	description,
	timeLabel,
	timeId,
	saveLabel,
	open,
	onOpenChange,
	onClose,
	isTimeSelectOpen,
	onTimeDropdownOpenChange,
	selectedDate,
	defaultMonth,
	formattedValue,
	timeValue,
	onDateSelect,
	onTimeChange,
	isDateDisabled,
	calendarLocale
}: PhaseFieldProps) => (
	<Field className="min-w-0">
		<div className="space-y-3 rounded-lg border border-border/70 bg-background/60 p-3 sm:p-4">
			<div>
				<p className="text-sm font-semibold text-foreground">{title}</p>
				<p className="mt-1 text-xs text-muted-foreground">{description}</p>
			</div>
			<FieldContent>
				<Popover
					open={open}
					onOpenChange={(nextOpen) => {
						if (!nextOpen && isTimeSelectOpen) return
						onOpenChange(nextOpen)
					}}
				>
					<PopoverTrigger asChild>
						<InputField asChild className="h-9 w-full">
							<Button
								type="button"
								variant="outline"
								aria-label={title}
								className="h-9 w-full justify-between gap-2 overflow-hidden px-3 ring-inset-1 ring-muted"
							>
								<span
									className={`min-w-0 flex-1 truncate pl-6 text-center ${
										selectedDate ? 'font-medium text-foreground' : 'text-muted-foreground'
									}`}
								>
									{formattedValue}
								</span>
								<CalendarIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
							</Button>
						</InputField>
					</PopoverTrigger>
					<PopoverContent
						align="start"
						className="z-[60] w-auto p-0"
						onInteractOutside={(e) => {
							if (isTimeSelectOpen) e.preventDefault()
						}}
					>
						<Calendar
							mode="single"
							locale={calendarLocale}
							selected={selectedDate}
							defaultMonth={defaultMonth}
							onSelect={onDateSelect}
							numberOfMonths={1}
							disabled={isDateDisabled}
						/>
						<div className="space-y-3 border-t border-border p-3">
							<TimePicker
								label={timeLabel}
								id={timeId}
								value={timeValue}
								onChange={onTimeChange}
								onDropdownOpenChange={onTimeDropdownOpenChange}
								disabled={!selectedDate}
							/>
							<div className="flex justify-end">
								<Button
									type="button"
									size="sm"
									className="h-8 px-3 text-xs"
									onClick={onClose}
								>
									{saveLabel}
								</Button>
							</div>
						</div>
					</PopoverContent>
				</Popover>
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
	const [openPicker, setOpenPicker] = useState<'suggestions' | 'voting' | null>(null)
	const [isTimeSelectOpen, setIsTimeSelectOpen] = useState(false)
	const { t, i18n } = useTranslation('pages')
	const currentLanguage = i18n.resolvedLanguage ?? i18n.language
	const calendarLocale = currentLanguage.startsWith('fi') ? fi : currentLanguage.startsWith('sv') ? sv : enUS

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

	const formatDate = (date: Date | undefined) => {
		if (!date) return t('newCycleSettings.date.chooseDate')
		return new Intl.DateTimeFormat(currentLanguage).format(date)
	}

	const formatDateTime = (date: Date | undefined) => {
		if (!date) return t('newCycleSettings.date.chooseDateTime')
		return `${formatDate(date)} · ${formatTimeValue(date)}`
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
					open={openPicker === 'suggestions'}
					onOpenChange={(open) => setOpenPicker(open ? 'suggestions' : null)}
					onClose={() => setOpenPicker(null)}
					isTimeSelectOpen={isTimeSelectOpen}
					onTimeDropdownOpenChange={setIsTimeSelectOpen}
					selectedDate={dateRange?.from}
					defaultMonth={dateRange?.from ?? new Date()}
					formattedValue={formatDateTime(dateRange?.from)}
					timeValue={startTime}
					onDateSelect={handleSuggestionsDateSelect}
					onTimeChange={handleStartTimeChange}
					isDateDisabled={(date) =>
						(!allowPastDates && date < new Date(new Date().setHours(0, 0, 0, 0))) ||
						(dateRange?.to !== undefined && applyTimeToDate(date, startTime) >= dateRange.to)
					}
					calendarLocale={calendarLocale}
				/>

				<PhaseDateTimeField
					title={t('newCycleSettings.date.votingEndTitle')}
					description={t('newCycleSettings.date.votingEndDescription')}
					timeLabel={timeLabel}
					timeId="time-to"
					saveLabel={saveLabel}
					open={openPicker === 'voting'}
					onOpenChange={(open) => setOpenPicker(open ? 'voting' : null)}
					onClose={() => setOpenPicker(null)}
					isTimeSelectOpen={isTimeSelectOpen}
					onTimeDropdownOpenChange={setIsTimeSelectOpen}
					selectedDate={dateRange?.to}
					defaultMonth={dateRange?.to ?? dateRange?.from ?? new Date()}
					formattedValue={formatDateTime(dateRange?.to)}
					timeValue={endTime}
					onDateSelect={handleVotingDateSelect}
					onTimeChange={handleEndTimeChange}
					isDateDisabled={(date) =>
						(!allowPastDates && date < new Date(new Date().setHours(0, 0, 0, 0))) ||
						(dateRange?.from !== undefined && applyTimeToDate(date, endTime) <= dateRange.from)
					}
					calendarLocale={calendarLocale}
				/>
			</FieldGroup>
			{children}
		</div>
	)
}