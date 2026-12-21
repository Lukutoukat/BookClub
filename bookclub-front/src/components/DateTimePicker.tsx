import { useState } from 'react'
import { CalendarIcon } from 'lucide-react'
import { enUS, fi, sv } from 'react-day-picker/locale'
import { useTranslation } from 'react-i18next'

import { Calendar } from '@/components/ui/calendar'
import { Button } from '@/components/ui/button'
import { InputField } from '@/components/ui/input-field'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { TimePicker } from '@/components/TimePicker'

type Props = {
	id?: string
	title: string
	selectedDate: Date | undefined
	defaultMonth?: Date
	timeValue: string
	timeId: string
	timeLabel: string
	saveLabel: string
	onDateSelect: (date: Date | undefined) => void
	onTimeChange: (time: string) => void
	isDateDisabled?: (date: Date) => boolean
}

export const DateTimePicker = ({
	id,
	title,
	selectedDate,
	defaultMonth,
	timeValue,
	timeId,
	timeLabel,
	saveLabel,
	onDateSelect,
	onTimeChange,
	isDateDisabled
}: Props) => {
	const { t, i18n } = useTranslation('pages')
	const [open, setOpen] = useState(false)
	const [isTimeSelectOpen, setIsTimeSelectOpen] = useState(false)
	const currentLanguage = i18n.resolvedLanguage ?? i18n.language
	const calendarLocale = currentLanguage.startsWith('fi') ? fi : currentLanguage.startsWith('sv') ? sv : enUS
	const formattedValue = selectedDate
		? `${new Intl.DateTimeFormat(currentLanguage).format(selectedDate)} · ${timeValue}`
		: t('newCycleSettings.date.chooseDateTime')

	return (
		<Popover
			open={open}
			onOpenChange={(nextOpen) => {
				if (!nextOpen && isTimeSelectOpen) return
				setOpen(nextOpen)
			}}
		>
			<PopoverTrigger asChild>
				<InputField asChild className="h-9 w-full">
					<Button
						id={id}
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
				onInteractOutside={(event) => {
					if (isTimeSelectOpen) event.preventDefault()
				}}
			>
				<Calendar
					mode="single"
					locale={calendarLocale}
					selected={selectedDate}
					defaultMonth={defaultMonth ?? selectedDate ?? new Date()}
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
						onDropdownOpenChange={setIsTimeSelectOpen}
						disabled={!selectedDate}
					/>
					<div className="flex justify-end">
						<Button
							type="button"
							size="sm"
							className="h-8 px-3 text-xs"
							onClick={() => setOpen(false)}
						>
							{saveLabel}
						</Button>
					</div>
				</div>
			</PopoverContent>
		</Popover>
	)
}

export const formatDateTimeLocal = (date: Date) =>
	new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
		.toISOString()
		.slice(0, 16)

export const getDateTimeLocalTime = (value: string) => value ? value.slice(11, 16) : '12:00'

export const updateDateTimeLocal = (
	value: string,
	date: Date | undefined,
	time = getDateTimeLocalTime(value)
) => {
	if (!date) return ''

	const [hours, minutes] = time.split(':').map(Number)
	const updatedDate = new Date(date)
	updatedDate.setHours(hours || 0, minutes || 0, 0, 0)
	return formatDateTimeLocal(updatedDate)
}
