import { useEffect, useState } from 'react'
import bookclubService from '../services/bookclubs'
import { useNavigate } from 'react-router-dom'
import { PageHeader } from './PageHeader'
import { ButtonDialog } from './ButtonDialog'
import { Card, CardContent } from './ui/card'
import { SectionHeader } from './SectionHeader'
import { BookclubMemberList } from './BookclubMemberList'
import { Input } from './ui/input'
import { Button } from './ui/button'
import { useNotification } from '@/context/NotificationContext.tsx'
import { getErrorMessage } from '@/lib/errorMessage.ts'
import { useTranslation } from 'react-i18next'

type Props = {
	bookclubId: string
}

export const ClubSettingsDisplay = ({ bookclubId }: Props) => {
	const { t } = useTranslation('pages')
	const navigate = useNavigate()
	const { showError, showSuccess } = useNotification()
	const [proposalLimit, setProposalLimit] = useState('')
	const [savingLimit, setSavingLimit] = useState(false)

	useEffect(() => {
		let active = true
		bookclubService.get(bookclubId)
			.then((club) => {
				if (active && club?.proposalLimit != null) setProposalLimit(String(club.proposalLimit))
			})
			.catch((error) => showError(getErrorMessage(error)))
		return () => { active = false }
	}, [bookclubId, showError])

	const handleLimitSave = async (event: React.FormEvent<HTMLFormElement>) => {
		event.preventDefault()
		const limit = proposalLimit.trim() === '' ? null : Number(proposalLimit)
		if (limit !== null && (!Number.isSafeInteger(limit) || limit < 1)) {
			showError(t('proposalLimit.validation', { ns: 'proposalLimit' }))
			return
		}
		setSavingLimit(true)
		try {
			await bookclubService.updateProposalLimit(bookclubId, limit)
			showSuccess(t('proposalLimit.saved', { ns: 'proposalLimit' }))
		} catch (error) {
			showError(getErrorMessage(error, t('proposalLimit.saveError', { ns: 'proposalLimit' })))
		} finally {
			setSavingLimit(false)
		}
	}

	const handleDeletion = async (event: React.SyntheticEvent<HTMLButtonElement>) => {
		event.preventDefault()
		try {
			await bookclubService.remove(bookclubId)
			await navigate('/home', { replace: true })
		} catch (error) {
			const errorMessage = getErrorMessage(error)
			showError('Failed to delete club: ' + errorMessage)
		}
	}

	return (
		<>
			<PageHeader
				badgeText={t('labels.settings', { ns: 'common' })}
				title={t('club.settings.title')}
				description={t('club.settings.description')}
				buttonText={t('actions.back', { ns: 'common' })}
				buttonOnClick={async () => {
					try { await navigate(`/club/${bookclubId}`) } catch {}
				}}
			/>
			<Card className="card-base">
				<SectionHeader
					title={t('club.settings.manageMembers.title')}
					description={t('club.settings.manageMembers.description')}
				/>
				<CardContent>
					<BookclubMemberList bookclubId={bookclubId} canManageMembers={true} className="member-list" />
				</CardContent>
				<SectionHeader
					title={t('proposalLimit.title', { ns: 'proposalLimit' })}
					description={t('proposalLimit.description', { ns: 'proposalLimit' })}
				/>
				<CardContent>
					<form onSubmit={handleLimitSave} className="flex flex-col gap-3 sm:flex-row sm:items-end">
						<div className="flex-1">
							<label htmlFor="proposal-limit" className="mb-2 block text-sm font-medium">
								{t('proposalLimit.fieldLabel', { ns: 'proposalLimit' })}
							</label>
							<Input
								id="proposal-limit"
								aria-label={t('proposalLimit.fieldLabel', { ns: 'proposalLimit' })}
								type="number"
								min={1}
								step={1}
								value={proposalLimit}
								onChange={(event) => setProposalLimit(event.target.value)}
								placeholder={t('proposalLimit.noLimit', { ns: 'proposalLimit' })}
							/>
						</div>
						<Button type="submit" disabled={savingLimit}>
							{savingLimit
								? t('proposalLimit.saving', { ns: 'proposalLimit' })
								: t('actions.update', { ns: 'common' })}
						</Button>
					</form>
				</CardContent>
				<SectionHeader
					title={t('club.settings.manageClub.title')}
					description={t('club.settings.manageClub.description')}
				/>
				<CardContent className="card-content">
					<ButtonDialog
						buttonText={t('actions.deleteClub', { ns: 'common' })}
						buttonOnClick={handleDeletion}
						alertDialogDescription={t('club.settings.deleteWarning')}
						alertDialogContinueText={t('actions.delete', { ns: 'common' })}
						alertDialogText={t('club.settings.deleteQuestion')}
					/>
				</CardContent>
			</Card>
		</>
	)
}

export default ClubSettingsDisplay
