import { ButtonDialog } from '@/components/ButtonDialog'
import { LogOut } from 'lucide-react'
import { useTranslation } from 'react-i18next'

type LogoutButtonProps = {
	onLogout: () => void
	iconOnly?: boolean
	className?: string
}

export const LogoutButton = ({ onLogout, iconOnly = false, className }: LogoutButtonProps) => {
	const { t } = useTranslation()
	const label = t('settings.account.logout', { ns: 'pages' })

	return (
		<ButtonDialog
			buttonText={iconOnly ? '' : label}
			buttonTitle={label}
			buttonAriaLabel={label}
			buttonVariant="outline"
			buttonClassName={className}
			buttonOnClick={onLogout}
			alertDialogText={t('settings.account.logoutQuestion', { ns: 'pages' })}
			alertDialogDescription={t('settings.account.logoutWarning', { ns: 'pages' })}
			alertDialogContinueText={label}
			alertDialogCancelText={t('actions.cancel', { ns: 'common' })}
		>
			<LogOut aria-hidden="true" />
		</ButtonDialog>
	)
}
