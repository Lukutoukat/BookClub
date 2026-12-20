import { Card, CardContent } from '@/components/ui/card'

import { Button } from '@/components/ui/button'
import { useState, type FormEvent } from 'react'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { SectionHeader } from '@/components/SectionHeader'
import { LogoutButton } from '@/components/LogoutButton'
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger
} from '@/components/ui/dialog'

import userService from '@/services/users'
import { ButtonDialog } from '@/components/ButtonDialog.tsx'
import { useNotification } from '@/context/NotificationContext.tsx'
import { getErrorMessage } from '@/lib/errorMessage.ts'

import { useTranslation } from 'react-i18next'
import { AxiosError } from 'axios'
import { Check, X } from 'lucide-react'

const PasswordStatusIcon = ({ valid }: { valid: boolean }) => valid
	? <Check aria-hidden="true" className="size-4 text-foreground" />
	: <X aria-hidden="true" className="size-4 text-dangerous" />

type AccountSettingsProps = {
	handleLogOut: () => void
}

const AccountSettings = ({ handleLogOut }: AccountSettingsProps) => {
	const { t } = useTranslation('pages')
	const [deleting, setDeleting] = useState(false)
	const [passwordDialogOpen, setPasswordDialogOpen] = useState(false)
	const [currentPassword, setCurrentPassword] = useState('')
	const [newPassword, setNewPassword] = useState('')
	const [confirmPassword, setConfirmPassword] = useState('')
	const [changingPassword, setChangingPassword] = useState(false)
	const [passwordError, setPasswordError] = useState<string | null>(null)
	const { showSuccess, showError } = useNotification()
	const passwordsMatch = confirmPassword.length > 0 && newPassword === confirmPassword

	const resetPasswordForm = () => {
		setCurrentPassword('')
		setNewPassword('')
		setConfirmPassword('')
		setPasswordError(null)
	}

	const handlePasswordDialogOpenChange = (open: boolean) => {
		setPasswordDialogOpen(open)
		if (!open) {
			resetPasswordForm()
		}
	}

	const changePassword = async (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault()
		if (changingPassword || !currentPassword || newPassword.length < 10 || !passwordsMatch) {
			return
		}

		setChangingPassword(true)
		setPasswordError(null)
		try {
			await userService.changePassword({ currentPassword, newPassword })
			handlePasswordDialogOpenChange(false)
			showSuccess(t('settings.account.passwordChangeSuccess'))
		} catch (error: unknown) {
			const responseData: unknown = error instanceof AxiosError
				? error.response?.data
				: undefined
			if (responseData && typeof responseData === 'object' && 'error' in responseData) {
				const errorCode = responseData.error
				if (errorCode === 'invalid_current_password') {
					setPasswordError(t('settings.account.invalidCurrentPassword'))
				} else if (errorCode === 'password_too_short') {
					setPasswordError(t('settings.account.passwordRequirement'))
				} else if (errorCode === 'same_password') {
					setPasswordError(t('settings.account.passwordMustDiffer'))
				} else {
					setPasswordError(t('settings.account.passwordChangeFailed'))
				}
			} else {
				setPasswordError(t('settings.account.passwordChangeFailed'))
			}
		} finally {
			setChangingPassword(false)
		}
	}

	const deleteAccount = async () => {
		// Set deletion state
		setDeleting(true)

		// Attempt to request deletion
		try {
			// Delete account and log out
			await userService.requestDeletion()
			handleLogOut()
		} catch (error) {
			// Failed to delete
			const errorMessage = getErrorMessage(error)
			showError('Failed to delete account: ' + errorMessage)
		} finally {
			// Reset deletion state
			setDeleting(false)
		}
	}

	return (
		<Card className="border-border/60 bg-card/90 shadow-lg shadow-slate-950/5 backdrop-blur">
			<SectionHeader
				title={t('settings.account.title')}
				description={t('settings.account.description')}
			/>

			<CardContent className="space-y-6 pt-4 sm:pt-8">
				<div className="space-y-3">
					<Label>{t('settings.account.sessionLabel')}</Label>
					<p className="text-sm text-muted-foreground">{t('settings.account.sessionDescription')}</p>
					<LogoutButton onLogout={handleLogOut} />
				</div>

				<div className="space-y-3">
					<Label>{t('settings.account.passwordLabel')}</Label>
					<p className="text-sm text-muted-foreground">{t('settings.account.passwordDescription')}</p>
					<Dialog
						open={passwordDialogOpen}
						onOpenChange={(open) => {
							if (!changingPassword) {
								handlePasswordDialogOpenChange(open)
							}
						}}
					>
						<DialogTrigger asChild>
							<Button type="button" variant="secondary">
								{t('settings.account.changePassword')}
							</Button>
						</DialogTrigger>
						<DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
							<DialogHeader>
								<DialogTitle>{t('settings.account.changePassword')}</DialogTitle>
								<DialogDescription>{t('settings.account.passwordDialogDescription')}</DialogDescription>
							</DialogHeader>
							<form onSubmit={changePassword} className="space-y-4">
								<div className="space-y-2">
									<Label htmlFor="current-password">{t('settings.account.currentPassword')}</Label>
									<Input
										id="current-password"
										type="password"
										autoComplete="current-password"
										value={currentPassword}
										onChange={(event) => setCurrentPassword(event.target.value)}
										required
									/>
								</div>
								<div className="space-y-2">
									<Label htmlFor="new-password">{t('settings.account.newPassword')}</Label>
									<Input
										id="new-password"
										type="password"
										autoComplete="new-password"
										minLength={10}
										maxLength={72}
										value={newPassword}
										onChange={(event) => setNewPassword(event.target.value)}
										aria-describedby="new-password-requirements"
										required
									/>
									<p id="new-password-requirements" className="flex items-center gap-2 text-sm text-muted-foreground">
										<PasswordStatusIcon valid={newPassword.length >= 10} />
										{t('settings.account.passwordRequirement')}
									</p>
								</div>
								<div className="space-y-2">
									<Label htmlFor="confirm-new-password">{t('settings.account.confirmNewPassword')}</Label>
									<Input
										id="confirm-new-password"
										type="password"
										autoComplete="new-password"
										value={confirmPassword}
										onChange={(event) => setConfirmPassword(event.target.value)}
										aria-describedby="password-match-status"
										aria-invalid={confirmPassword.length > 0 && !passwordsMatch}
										required
										maxLength={72}
									/>
									<p
										id="password-match-status"
										aria-live="polite"
										className="flex items-center gap-2 text-sm text-muted-foreground"
									>
										<PasswordStatusIcon valid={passwordsMatch} />
										{confirmPassword.length === 0
											? t('settings.account.passwordMatchPending')
											: passwordsMatch
												? t('settings.account.passwordsMatch')
												: t('settings.account.passwordsDoNotMatch')}
									</p>
								</div>
								{passwordError && (
									<p role="alert" className="rounded-2xl form-error">{passwordError}</p>
								)}
								<DialogFooter>
									<Button
										type="submit"
									>
										{changingPassword
											? t('settings.account.changingPassword')
											: t('settings.account.changePassword')}
									</Button>
								</DialogFooter>
							</form>
						</DialogContent>
					</Dialog>
				</div>

				<div className="space-y-3">
					<Label>{t('settings.account.deletionLabel')}</Label>
					<p className="text-sm text-muted-foreground">{t('settings.account.deletionDescription')}</p>
					<ButtonDialog
						buttonText={deleting ? t('settings.account.deleting') : t('settings.account.delete')}
						buttonVariant="destructive"
						alertDialogContinueVariant="destructive"
						buttonOnClick={deleteAccount}
						disabled={deleting}
						alertDialogDescription={t('settings.account.deleteWarning')}
						alertDialogContinueText={t('actions.delete', { ns: 'common' })}
						alertDialogText={t('settings.account.deleteQuestion')}
					/>
				</div>
			</CardContent>
		</Card>
	)
}

export default AccountSettings
