import { useEffect, useState } from 'react'
import { PageHeader } from '../components/PageHeader'
import { useTranslation } from 'react-i18next'
import bookclubService from '@/services/bookclubs'
import {Button} from "@/components/ui/button.tsx";
import {CopyIcon, RefreshCcwIcon} from "lucide-react";
import {useNotification} from "@/context/NotificationContext.tsx";
import {ButtonDialog} from "@/components/ButtonDialog.tsx";

type Bookclub = {
	id: string
	name: string
	invite_code?: string
}

type Props = {
	bookclubId: string
}

export const BookclubComponent = ({ bookclubId }: Props) => {
	const { t } = useTranslation('pages')
	const [bookclub, setBookclub] = useState<Bookclub | null>(null)
	const [loading, setLoading] = useState(true)
	const {showSuccess, showError} = useNotification()

	const fetchBookclub = async () => {
		try {
			const bookclub = await bookclubService.get(bookclubId)
			setBookclub(bookclub ?? null)
		} finally {
			setLoading(false)
		}
	}

	useEffect(() => {
		void fetchBookclub()
	}, [bookclubId])

	const copyInviteCode = async () => {
		try {
			if (!bookclub?.invite_code) {
				return;
			}
			await navigator.clipboard.writeText(bookclub.invite_code)
			showSuccess(t('club.invite.copied'))
		} catch {
		}
	}

	const refreshInviteCode = async () => {
		try {
			if (!bookclub)
				return
			await bookclubService.refreshCode(bookclub.id)
			await fetchBookclub()
			showSuccess(t('club.invite.refreshed'))
		} catch {
			showError(t('club.invite.refreshFailed'))
		}
	}

	if (loading) return null
	if (!bookclub) return <div>{t('club.notFound')}</div>

	return (
		<>
			<PageHeader
				badgeText={t('labels.club', { ns: 'common' })}
				title={bookclub.name}
				description={t('club.description')}
			>
				{bookclub.invite_code &&
					<div className="flex w-full justify-end gap-1">
						<Button
							className="rounded-xl rounded-l-4xl"
							variant="outline"
							onClick={copyInviteCode}
						>
							{bookclub.invite_code}
							<CopyIcon />
						</Button>
						<ButtonDialog
							buttonClassName="rounded-xl rounded-r-4xl"
							buttonVariant="outline"
							buttonOnClick={refreshInviteCode}
							buttonText=""
							buttonTitle={t('club.invite.refreshTitle')}
							alertDialogText={t('club.invite.refreshConfirm')}
							alertDialogDescription={t('club.invite.refreshWarning')}
							alertDialogContinueText={t('club.invite.refresh')}
							alertDialogCancelText={t('actions.cancel', {ns: 'common'})}
						>
							<RefreshCcwIcon />
						</ButtonDialog>
					</div>
				}
			</PageHeader>
		</>
	)
}
