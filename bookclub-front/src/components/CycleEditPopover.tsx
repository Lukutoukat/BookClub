import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { type DateRange } from 'react-day-picker'

import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { RangeCalendarPopover } from '@/components/RangeCalendarPopover'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { getErrorMessage } from '@/lib/errorMessage'
import cycleService, { type CycleFields } from '@/services/cycle'

type Props = {
	cycle: CycleFields
	onUpdated: (cycle: CycleFields) => void
}

const getCycleDateRange = (cycle: CycleFields): DateRange | undefined => {
	const from = cycle.proposalEnd ? new Date(cycle.proposalEnd) : undefined
	const to = cycle.votingEnd ? new Date(cycle.votingEnd) : undefined
	if (!from && !to) return undefined
	return { from, to }
}

const CycleEditPopover = ({ cycle, onUpdated }: Props) => {
	const { t } = useTranslation()
	const [open, setOpen] = useState(false)
	const [confirmVotingSystemChange, setConfirmVotingSystemChange] = useState(false)
	const [dateRange, setDateRange] = useState<DateRange | undefined>(() => getCycleDateRange(cycle))
	const [votingSystem, setVotingSystem] = useState(cycle.votingSystem ?? 'three-level')
	const [errorMessage, setErrorMessage] = useState<string | null>(null)
	const [isSaving, setIsSaving] = useState(false)

	useEffect(() => {
		setDateRange(getCycleDateRange(cycle))
		setVotingSystem(cycle.votingSystem ?? 'three-level')
	}, [cycle])

	const saveChanges = async () => {
		const proposalEndDate = dateRange?.from
		const votingEndDate = dateRange?.to
		if (!proposalEndDate || !votingEndDate || Number.isNaN(proposalEndDate.getTime()) || Number.isNaN(votingEndDate.getTime())) {
			setErrorMessage(t('newCycleSettings.edit.invalidDates', { ns: 'pages' }))
			return
		}
		if (proposalEndDate >= votingEndDate) {
			setErrorMessage(t('newCycleSettings.edit.invalidOrder', { ns: 'pages' }))
			return
		}

		setErrorMessage(null)
		setIsSaving(true)
		try {
			const updatedCycle = await cycleService.update(cycle.id, {
				proposalEnd: proposalEndDate,
				votingEnd: votingEndDate,
				votingSystem
			})
			onUpdated(updatedCycle)
			setConfirmVotingSystemChange(false)
			setOpen(false)
		} catch (error) {
			setErrorMessage(getErrorMessage(error))
		} finally {
			setIsSaving(false)
		}
	}

	const handleSave = () => {
		if (votingSystem !== (cycle.votingSystem ?? 'three-level')) {
			setConfirmVotingSystemChange(true)
			return
		}
		void saveChanges()
	}

	return (
		<>
			<Popover open={open} onOpenChange={setOpen}>
				<PopoverTrigger asChild>
					<Button type="button" variant="outline" size="sm" aria-label={t('actions.edit', { ns: 'common' })}>
						{t('actions.edit', { ns: 'common' })}
					</Button>
				</PopoverTrigger>
				<PopoverContent align="end" className="w-[min(48rem,calc(100vw-2rem))] max-h-[85vh] overflow-y-auto">
					<div className="space-y-4 px-4">
						<div>
							<h3 className="font-heading text-base font-medium">{t('newCycleSettings.edit.title', { ns: 'pages' })}</h3>
							<p className="text-sm text-muted-foreground">{t('newCycleSettings.edit.description', { ns: 'pages' })}</p>
						</div>
						<div className="space-y-2">
							<Label htmlFor={`voting-system-${cycle.id}`}>{t('newCycleSettings.votingSystem', { ns: 'pages' })}</Label>
							<Select value={votingSystem} onValueChange={setVotingSystem}>
								<SelectTrigger id={`voting-system-${cycle.id}`} aria-label={t('newCycleSettings.votingSystem', { ns: 'pages' })}>
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									<SelectItem value="three-level">{t('newCycleSettings.threeLevel', { ns: 'pages' })}</SelectItem>
									<SelectItem value="binary">{t('newCycleSettings.binary', { ns: 'pages' })}</SelectItem>
								</SelectContent>
							</Select>
						</div>
						<RangeCalendarPopover dateRange={dateRange} setDateRange={setDateRange} allowPastDates>
							<div className="flex justify-end gap-2 px-4 pb-4 sm:px-6">
								<Button type="button" variant="outline" onClick={() => setOpen(false)}>{t('actions.cancel', { ns: 'common' })}</Button>
								<Button type="button" onClick={handleSave} disabled={isSaving}>{t('actions.update', { ns: 'common' })}</Button>
							</div>
						</RangeCalendarPopover>
						{errorMessage && <p role="alert" className="text-sm text-destructive">{errorMessage}</p>}
					</div>
				</PopoverContent>
			</Popover>
			<AlertDialog open={confirmVotingSystemChange} onOpenChange={setConfirmVotingSystemChange}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>{t('newCycleSettings.edit.votingSystemChangeTitle', { ns: 'pages' })}</AlertDialogTitle>
						<AlertDialogDescription>{t('newCycleSettings.edit.votingSystemChangeWarning', { ns: 'pages' })}</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>{t('actions.cancel', { ns: 'common' })}</AlertDialogCancel>
						<AlertDialogAction variant="destructive" onClick={() => void saveChanges()}>
							{t('newCycleSettings.edit.confirmVotingSystemChange', { ns: 'pages' })}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</>
	)
}

export default CycleEditPopover