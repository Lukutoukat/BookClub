import { Badge } from '@/components/ui/badge'
import { LogoutButton } from '@/components/LogoutButton'
import { useContext } from 'react'
import { AppContext } from '@/context/AppContext.tsx'
import { useLogin } from '@/hooks/useLogin'
import { useTranslation } from 'react-i18next'

export const UserLoginDisplay = () => {
	const { t } = useTranslation()
	const { user } = useContext(AppContext);
	const { logout } = useLogin()

	if (!user) return null;

	try {
		return (
			<div className="inline-flex items-center gap-1">
				<Badge
					variant="outline"
					className="w-fit rounded-xl rounded-l-4xl uppercase tracking-[0.2em] text-[0.7rem] sm:text-xs"
				>
					{t('labels.loggedInAs', { name: user.name })}
				</Badge>
				<LogoutButton
					onLogout={logout}
					iconOnly
					className="size-9 rounded-xl rounded-r-4xl"
				/>
			</div>
		)
	} catch {
		return null
	}
}
