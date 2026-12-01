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
		console.log("using effect!!")
		void fetchBookclub()
	}, [bookclubId])

	const copyInviteCode = async () => {
		try {
			if (!bookclub?.invite_code) {
				return;
			}
			await navigator.clipboard.writeText(bookclub.invite_code)
			showSuccess("Copied invite code!")
		} catch {
		}
	}

	const refreshInviteCode = async () => {
		try {
			if (!bookclub)
				return
			await bookclubService.refreshCode(bookclub.id)
			await fetchBookclub()
		} catch {
			showError("Failed to refresh invite code")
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
							buttonTitle="Refresh invite code"
							alertDialogText="Refresh Invite Code?"
							alertDialogDescription="New members won't be able to join using the old code."
							alertDialogContinueText="Refresh"
							alertDialogCancelText="Cancel"
						>
							<RefreshCcwIcon />
						</ButtonDialog>
					</div>
				}
			</PageHeader>
		</>
	)
}
