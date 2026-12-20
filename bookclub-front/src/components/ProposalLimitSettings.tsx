import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import bookclubService from '@/services/bookclubs'
import { useNotification } from '@/context/NotificationContext.tsx'
import { getErrorMessage } from '@/lib/errorMessage.ts'
import { Card, CardContent } from '@/components/ui/card'
import { SectionHeader } from '@/components/SectionHeader'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'

type Props = {
	bookclubId: string
}

const ProposalLimitSettings = ({ bookclubId }: Props) => {
	const { t } = useTranslation('pages')
	const { showError, showSuccess } = useNotification()
	const [proposalLimit, setProposalLimit] = useState('')
	const [saving, setSaving] = useState(false)

	useEffect(() => {
		let active = true

		bookclubService.get(bookclubId)
			.then((club) => {
if (active) {
					setProposalLimit(club?.proposalLimit == null ? '' : String(club.proposalLimit))
				}
			})
			.catch((error) => {
				if (active) {
					showError(getErrorMessage(error))
				}
			})

		return () => {
			active = false
		}
	}, [bookclubId, showError])

	const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
		event.preventDefault()

		const limit = proposalLimit.trim() === '' ? null : Number(proposalLimit)

		if (limit !== null && (!Number.isSafeInteger(limit) || limit < 1)) {
			showError(t('proposalLimit.validation'))
			return
		}

		setSaving(true)

		try {
			await bookclubService.updateProposalLimit(bookclubId, limit)
			showSuccess(t('proposalLimit.saved'))
		} catch (error) {
			showError(
				getErrorMessage(
					error,
					t('proposalLimit.saveError')
				)
			)
		} finally {
			setSaving(false)
		}
	}
	return (
		<Card className="settings-card">
			<SectionHeader
				title={t('proposalLimit.title')}
				description={t('proposalLimit.description')}
			/>

			<CardContent>
				<form
					onSubmit={handleSave}
					className="flex flex-col gap-3 sm:flex-row sm:items-end"
				>
					<div className="flex-1">
						<label
							htmlFor="proposal-limit"
							className="mb-2 block text-sm font-medium"
						>
							{t('proposalLimit.fieldLabel')}
						</label>

						<Input
							id="proposal-limit"
							aria-label={t('proposalLimit.fieldLabel')}
							type="number"
							min={1}
							step={1}
							value={proposalLimit}
							onChange={(event) => setProposalLimit(event.target.value)}
							placeholder={t('proposalLimit.noLimit')}
						/>
					</div>

					<Button type="submit" disabled={saving}>
						{saving
							? t('proposalLimit.saving')
							: t('actions.update', { ns: 'common' })}
					</Button>
				</form>
			</CardContent>
		</Card>
	)
}

export default ProposalLimitSettings
