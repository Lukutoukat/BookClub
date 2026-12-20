import { useEffect, useState } from 'react'
import { FastForwardIcon, PencilIcon } from 'lucide-react'
import { type DateRange } from 'react-day-picker'
import { useTranslation } from 'react-i18next'

import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
	AlertDialogTrigger
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger
} from '@/components/ui/dialog'
import { Separator } from '@/components/ui/separator'
import { NewCycleSettings, type VotingSystem } from './NewCycleSettings'
import { RangeCalendarComponent } from './RangeCalendarComponent'
import cycleService, { type CycleFields } from '@/services/cycle'
import { getErrorMessage } from '@/lib/errorMessage'
import { useNotification } from '@/context/NotificationContext'

type Props = {
	cycle: CycleFields
	onUpdated: (updatedCycle: CycleFields) => void
}

const isVotingSystem = (value: string | undefined): value is VotingSystem =>
	value === 'binary' || value === 'three-level'

export const CycleEditDialog = ({ cycle, onUpdated }: Props) => {
	const { t } = useTranslation(['common', 'pages'])
	const { showSuccess, showError } = useNotification()
	const [open, setOpen] = useState(false)
	const [isSubmitting, setIsSubmitting] = useState(false)
	const [confirmVotingSystemChange, setConfirmVotingSystemChange] = useState(false)

	const [votingSystem, setVotingSystem] = useState<VotingSystem>(() =>
		isVotingSystem(cycle.votingSystem) ? cycle.votingSystem : 'three-level'
	)
	const [dateRange, setDateRange] = useState<DateRange | undefined>(() => ({
		from: cycle.proposalEnd ? new Date(cycle.proposalEnd) : undefined,
		to: cycle.votingEnd ? new Date(cycle.votingEnd) : undefined
	}))

	useEffect(() => {
		if (!open) return
		setVotingSystem(isVotingSystem(cycle.votingSystem) ? cycle.votingSystem : 'three-level')
		setDateRange({
			from: cycle.proposalEnd ? new Date(cycle.proposalEnd) : undefined,
			to: cycle.votingEnd ? new Date(cycle.votingEnd) : undefined
		})
	}, [open, cycle])

	const now = new Date()
	const isCompleted = Boolean(cycle.votingEnd && new Date(cycle.votingEnd) <= now)
	const isSuggestPhase = Boolean(cycle.proposalEnd && new Date(cycle.proposalEnd) > now)
	const currentVotingSystem = isVotingSystem(cycle.votingSystem) ? cycle.votingSystem : 'three-level'

	const handleEndPhase = async () => {
		if (isSubmitting || isCompleted) return

		setIsSubmitting(true)
		const endTimestamp = new Date()

		try {
			const updated = await cycleService.update(cycle.id, {
				proposalEnd: isSuggestPhase
					? endTimestamp
					: cycle.proposalEnd
						? new Date(cycle.proposalEnd)
						: undefined,
				votingEnd: !isSuggestPhase
					? endTimestamp
					: cycle.votingEnd
						? new Date(cycle.votingEnd)
						: undefined,
				votingSystem
			})
			onUpdated(updated)
			showSuccess(t('success.phaseSkipped', { ns: 'messages' }))
		} catch (error) {
			showError(getErrorMessage(error, t('error.generic.unexpected', { ns: 'messages' })))
		} finally {
			setIsSubmitting(false)
		}
	}

	const handleSave = async () => {
		if (!dateRange?.from || !dateRange.to || isSubmitting) return

		setIsSubmitting(true)
		try {
			const updated = await cycleService.update(cycle.id, {
				proposalEnd: dateRange.from,
				votingEnd: dateRange.to,
				votingSystem
			})
			onUpdated(updated)
			setOpen(false)
			showSuccess(t('success.cycleEdited', { ns: 'messages' }))
		} catch (error) {
			showError(getErrorMessage(error, t('error.generic.unexpected', { ns: 'messages' })))
		} finally {
			setIsSubmitting(false)
		}
	}

	const handleSaveRequest = () => {
		if (!dateRange?.from || !dateRange.to || isSubmitting) return
		if (votingSystem !== currentVotingSystem) {
			setConfirmVotingSystemChange(true)
			return
		}
		void handleSave()
	}

	return (
		<div className="flex flex-wrap items-center gap-2">
			{!isCompleted && (
				<AlertDialog>
					<AlertDialogTrigger asChild>
						<Button
							type="button"
							variant="dangerous"
							size="sm"
							className="gap-1.5 dark:bg-dangerous/70 dark:text-dangerous-foreground dark:hover:bg-dangerous"
							disabled={isSubmitting}
						>
							<FastForwardIcon className="size-4" aria-hidden="true" />
							<span>{t('actions.endPhase')}</span>
						</Button>
					</AlertDialogTrigger>

					<AlertDialogContent>
						<AlertDialogHeader>
							<AlertDialogTitle>
								{t(isSuggestPhase ? 'pages:newCycleSettings.phase.suggestPhase.endPhaseTitle' : 'pages:newCycleSettings.phase.votingPhase.endPhaseTitle')}
							</AlertDialogTitle>
							<AlertDialogDescription>
								{t(isSuggestPhase ? 'pages:newCycleSettings.phase.suggestPhase.endPhaseWarning' : 'pages:newCycleSettings.phase.votingPhase.endPhaseWarning')}

							</AlertDialogDescription>
						</AlertDialogHeader>

						<AlertDialogFooter>
							<AlertDialogCancel disabled={isSubmitting}>
								{t('actions.cancel')}
							</AlertDialogCancel>
							<AlertDialogAction
								onClick={() => void handleEndPhase()}
								disabled={isSubmitting}
							>
								{t('actions.endPhase')}
							</AlertDialogAction>
						</AlertDialogFooter>
					</AlertDialogContent>
				</AlertDialog>
			)}

			<Dialog open={open} onOpenChange={setOpen}>
				<DialogTrigger asChild>
					<Button
						type="button"
						variant="outline"
						size="sm"
						className="gap-1.5"
					>
						<PencilIcon className="size-4" aria-hidden="true" />
						<span>{t('pages:newCycleSettings.edit.title')}</span>
					</Button>
				</DialogTrigger>

				<DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
					<DialogHeader>
						<DialogTitle className="font-bold">
							{t('pages:newCycleSettings.edit.title')}
						</DialogTitle>
						<DialogDescription>
							{t('pages:newCycleSettings.edit.description')}
						</DialogDescription>
					</DialogHeader>

					<div className="space-y-6 py-2">
						<NewCycleSettings
							votingSystem={votingSystem}
							setVotingSystem={setVotingSystem}
						/>

						<Separator className="bg-border/60" />

						<RangeCalendarComponent
							dateRange={dateRange}
							setDateRange={setDateRange}
							allowPastDates
						/>
					</div>

					<DialogFooter className="gap-2 sm:gap-0">
						<Button
							type="button"
							variant="outline"
							onClick={() => setOpen(false)}
							disabled={isSubmitting}
						>
							{t('actions.cancel')}
						</Button>
						<Button
							type="button"
							onClick={handleSaveRequest}
							disabled={!dateRange?.from || !dateRange.to || isSubmitting}
						>
							{t('actions.save')}
						</Button>
					</DialogFooter>

					<AlertDialog open={confirmVotingSystemChange} onOpenChange={setConfirmVotingSystemChange}>
						<AlertDialogContent>
							<AlertDialogHeader>
								<AlertDialogTitle>
									{t('pages:newCycleSettings.edit.votingSystemChangeTitle')}
								</AlertDialogTitle>
								<AlertDialogDescription>
									{t('pages:newCycleSettings.edit.votingSystemChangeWarning')}
								</AlertDialogDescription>
							</AlertDialogHeader>
							<AlertDialogFooter>
								<AlertDialogCancel disabled={isSubmitting}>
									{t('actions.cancel')}
								</AlertDialogCancel>
								<AlertDialogAction
									onClick={() => void handleSave()}
									disabled={isSubmitting}
								>
									{t('pages:newCycleSettings.edit.confirmVotingSystemChange')}
								</AlertDialogAction>
							</AlertDialogFooter>
						</AlertDialogContent>
					</AlertDialog>
				</DialogContent>
			</Dialog>
		</div>
	)
}

export default CycleEditDialog