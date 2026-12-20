import { useState } from 'react'
import { AxiosError } from 'axios'
import userService, { type CreateUser } from '@/services/users'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldLabel, FieldContent } from '@/components/ui/field'
import { useLogin } from '@/hooks/useLogin'
import { useTranslation } from 'react-i18next'
import PasswordStatusIcon from '@/components/PasswordStatusIcon'
import { isValidPassword, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '@/lib/passwordPolicy'

const emptyUser: CreateUser = {
	email: '',
	name: '',
	password: ''
}

const RegistrationForm = () => {
	const { t, i18n } = useTranslation('pages')
	const [newUser, setNewUser] = useState<CreateUser>(emptyUser)
	const [confirmPassword, setConfirmPassword] = useState('')
	const [message, setMessage] = useState<string | null>(null)
	const { login } = useLogin()
	const passwordsMatch = confirmPassword.length > 0 && newUser.password === confirmPassword

	const handleChange = (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
		const { name, value } = event.target
		setMessage(null)

		if (name === 'confirmPassword') {
			setConfirmPassword(value)
			return
		}

		setNewUser((currentUser) => ({
			...currentUser,
			[name]: value
		}))
	}

	const getApiErrorMessage = (error: unknown): string => {
		if (!(error instanceof AxiosError)) {
			return t('error.generic.unexpected', { ns: 'messages' })
		}

		const responseData: unknown = error.response?.data
		if (!responseData || typeof responseData !== 'object' || !('error' in responseData)) {
			return t('error.api.registrationFailed', { ns: 'messages' })
		}

		const errorCode = responseData.error
		if (typeof errorCode !== 'string') {
			return t('error.api.registrationFailed', { ns: 'messages' })
		}

		const translationKey = `error.api.registration.${errorCode}`
		return i18n.exists(translationKey, { ns: 'messages' })
			? t(translationKey, { ns: 'messages' })
			: t('error.api.registration.failed', { ns: 'messages' })
	}

	const addUser = async (event: React.SyntheticEvent<HTMLFormElement>) => {
		event.preventDefault()
		if (!isValidPassword(newUser.password) || !passwordsMatch) {
			return
		}

		try {
			await userService.create(newUser)
			setNewUser(emptyUser)
			setConfirmPassword('')

			const loggedIn = await login(newUser.name, newUser.password)
			if (!loggedIn) {
				setMessage(t('error.api.registration.autoLoginFailed', { ns: 'messages' }))
			}
		} catch (error: unknown) {
			setMessage(getApiErrorMessage(error))
		}
	}

	return (
		<Card className="card-base">
			<CardHeader className="card-header">
				<CardTitle className="text-xl sm:text-2xl">{t('user.registerTitle')}</CardTitle>
				<CardDescription className="text-sm sm:text-base">{t('user.registerDescription')}</CardDescription>
			</CardHeader>

			<CardContent className="card-content pt-4">
				<form onSubmit={addUser} className="card-form">
					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 **:data-[slot=field]:gap-2">
						<Field className="sm:col-span-2">
							<FieldLabel htmlFor="email">{t('user.emailAddress')}</FieldLabel>
							<FieldContent>
								<Input
									id="email"
									name="email"
									type="email"
									value={newUser.email}
									onChange={handleChange}
									autoComplete="email"
									placeholder="you@example.com"
									required
								/>
							</FieldContent>
						</Field>

						<div className="sm:col-span-2">
							<Field>
								<FieldLabel htmlFor="name">{t('user.username')}</FieldLabel>
								<FieldContent>
									<Input
										id="name"
										name="name"
										value={newUser.name}
										onChange={handleChange}
										autoComplete="name"
										placeholder={t('user.username')}
										minLength={1}
										aria-describedby="username-hint"
										required
									/>
									<p id="username-hint" className="text-xs text-muted-foreground">
										{t('user.usernameHint')}
									</p>
								</FieldContent>
							</Field>
						</div>

						<Field>
							<FieldLabel htmlFor="password">{t('user.password')}</FieldLabel>
							<FieldContent>
								<Input
									id="password"
									type="password"
									name="password"
									value={newUser.password}
									onChange={handleChange}
									autoComplete="new-password"
									placeholder={t('placeholder.account.password', { ns: 'common' })}
									aria-describedby="password-requirements"
									title={t('user.passwordHint')}
									minLength={PASSWORD_MIN_LENGTH}
									maxLength={PASSWORD_MAX_LENGTH}
									required
								/>
								<p
									id="password-requirements"
									className="flex min-h-10 items-center gap-2 text-xs text-muted-foreground"
								>
									<PasswordStatusIcon valid={isValidPassword(newUser.password)} />
									{t('user.passwordHint')}
								</p>
							</FieldContent>
						</Field>

						<Field>
							<FieldLabel htmlFor="confirmPassword">{t('user.confirmPassword')}</FieldLabel>
							<FieldContent>
								<Input
									id="confirmPassword"
									type="password"
									name="confirmPassword"
									value={confirmPassword}
									onChange={handleChange}
									autoComplete="new-password"
									placeholder={t('placeholder.account.confirmPassword', { ns: 'common' })}
									aria-describedby="password-match-status"
									aria-invalid={confirmPassword.length > 0 && !passwordsMatch}
									maxLength={PASSWORD_MAX_LENGTH}
									required
								/>
								<p
									id="password-match-status"
									aria-live="polite"
									className="flex min-h-10 items-center gap-2 text-xs text-muted-foreground"
								>
									<PasswordStatusIcon valid={passwordsMatch} />
									{confirmPassword.length === 0
										? t('settings.account.passwordMatchPending')
										: passwordsMatch
											? t('settings.account.passwordsMatch')
											: t('settings.account.passwordsDoNotMatch')}
								</p>
							</FieldContent>
						</Field>
					</div>

					{message && (
						<div role="alert" className="rounded-2xl form-error">
							{message}
						</div>
					)}

					<div className="flex flex-col gap-3 border-t border-border/60 pt-4 sm:flex-row sm:items-center sm:justify-between sm:pt-5">
						<p className="max-w-md text-xs text-muted-foreground">
							{t('user.registerHint')}
						</p>
						<Button type="submit" size="lg" className="button-full-sm-auto">
							{t('user.registerButton')}
						</Button>
					</div>
				</form>
			</CardContent>
		</Card>
	)
}

export default RegistrationForm
