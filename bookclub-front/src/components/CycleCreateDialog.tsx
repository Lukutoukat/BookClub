import { useEffect, useState } from 'react'
import { addDays } from 'date-fns'
import { PlusIcon } from 'lucide-react'
import { type DateRange } from 'react-day-picker'
import { useTranslation } from 'react-i18next'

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
import { getErrorMessage } from '@/lib/errorMessage'
import cycleService, { type CreateCycle, type CycleFields } from '@/services/cycle'
import { NewCycleSettings, type VotingSystem } from './NewCycleSettings'
import { RangeCalendarComponent } from './RangeCalendarComponent'
import { useNotification } from '@/context/NotificationContext'

type Props = {
	bookclubId: string
	onCreated: (cycle: CycleFields) => void
}

const isVotingSystem = (value: string | undefined): value is VotingSystem =>
	value === 'binary' || value === 'three-level'

export const CycleCreateDialog = ({ bookclubId, onCreated }: Props) => {
	const { t } = useTranslation(['common', 'pages', 'messages'])
	const [open, setOpen] = useState(false)
	const [isSubmitting, setIsSubmitting] = useState(false)
	const [errorMessage, setErrorMessage] = useState<string | null>(null)
	const [votingSystem, setVotingSystem] = useState<VotingSystem>('three-level')
	const { showSuccess } = useNotification()
	const [dateRange, setDateRange] = useState<DateRange | undefined>(() => {
		const now = new Date()
		return { from: addDays(now, 14), to: addDays(now, 28) }
	})

	useEffect(() => {
		if (!open) return

		setErrorMessage(null)
		const resetForm = async () => {
			const now = new Date()
			setDateRange({ from: addDays(now, 14), to: addDays(now, 28) })
			setVotingSystem('three-level')
			try {
				const latestCycle = await cycleService.getLatestCycle(bookclubId)
				if (latestCycle?.votingSystem && isVotingSystem(latestCycle.votingSystem)) {
					setVotingSystem(latestCycle.votingSystem)
				}
			} catch {
				// Creating a cycle does not depend on loading the previous cycle.
			}
		}

		void resetForm()
	}, [open, bookclubId])

	const handleCreate = async () => {
		if (!dateRange?.from || !dateRange.to || isSubmitting) return

		setIsSubmitting(true)
		setErrorMessage(null)
		const cycle: CreateCycle = {
			bookclub_id: bookclubId,
			proposalEnd: dateRange.from,
			votingEnd: dateRange.to,
			votingSystem
		}

		try {
			const createdCycle = await cycleService.create(cycle)
			onCreated(createdCycle)
			setOpen(false)
			showSuccess(t('success.cycleCreated', { ns: 'messages' }))
		} catch (error) {
			setErrorMessage(getErrorMessage(error, t('error.api.createCycle', { ns: 'messages' })))
		} finally {
			setIsSubmitting(false)
		}
	}

	return (
		<Dialog open={open} onOpenChange={setOpen}>
			<DialogTrigger asChild>
				<Button type="button" size="sm" className="gap-1.5">
					<PlusIcon className="size-4" aria-hidden="true" />
					<span>{t('pages:club.settings.createCycle.title')}</span>
				</Button>
			</DialogTrigger>

			<DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
				<DialogHeader>
					<DialogTitle className="font-bold">
						{t('pages:club.settings.createCycle.title')}
					</DialogTitle>
					<DialogDescription>
						{t('pages:club.settings.createCycle.description')}
					</DialogDescription>
				</DialogHeader>

				<div className="space-y-6 py-2">
					<NewCycleSettings votingSystem={votingSystem} setVotingSystem={setVotingSystem} />
					<Separator className="bg-border/60" />
					<RangeCalendarComponent dateRange={dateRange} setDateRange={setDateRange} />
				</div>

				{errorMessage && <p role="alert" className="text-sm text-destructive">{errorMessage}</p>}

				<DialogFooter className="gap-2 sm:gap-0">
					<Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={isSubmitting}>
						{t('actions.cancel')}
					</Button>
					<Button
						type="button"
						onClick={() => void handleCreate()}
						disabled={!dateRange?.from || !dateRange.to || isSubmitting}
					>
						{t('actions.create')}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	)
}

export default CycleCreateDialog
