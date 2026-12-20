import { useState } from 'react'
import { AxiosError } from 'axios'
import { Check, X } from 'lucide-react'
import userService, { type CreateUser } from '@/services/users'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldLabel, FieldContent } from '@/components/ui/field'
import { useLogin } from '@/hooks/useLogin'
import { useTranslation } from 'react-i18next'

const emptyUser: CreateUser = {
	email: '',
	name: '',
	password: ''
}

const passwordLength = 10
const passwordMaxBytes = 72

const isValidPassword = (password: string) => {
	const byteLength = new TextEncoder().encode(password).length
	return password.length >= passwordLength && byteLength <= passwordMaxBytes
}

const PasswordStatusIcon = ({ valid }: { valid: boolean }) => valid
	? <Check aria-hidden="true" className="size-4 text-foreground" />
	: <X aria-hidden="true" className="size-4 text-dangerous" />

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

	const getValidationError = (): string | null => {
		if (!isValidPassword(newUser.password)) return t('user.passwordHint')
		if (newUser.password !== confirmPassword) {
			return t('error.validation.passwordMismatch', { ns: 'messages' })
		}
		return null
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

		const validationError = getValidationError()
		if (validationError) {
			setMessage(validationError)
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
							<FieldContent className="mt-auto">
								<Input
									id="password"
									type="password"
									name="password"
									className="mt-auto"
									value={newUser.password}
									onChange={handleChange}
									autoComplete="new-password"
									placeholder={t('placeholder.account.password', { ns: 'common' })}
									aria-describedby="password-requirements"
									title={t('user.passwordHint')}
									minLength={passwordLength}
									maxLength={passwordMaxBytes}
									required
								/>
								<p
									id="password-requirements"
									className="flex items-center gap-2 text-sm text-muted-foreground"
								>
									<PasswordStatusIcon valid={isValidPassword(newUser.password)} />
									{t('user.passwordHint')}
								</p>
							</FieldContent>
						</Field>

						<Field>
							<FieldLabel htmlFor="confirmPassword">{t('user.confirmPassword')}</FieldLabel>
							<FieldContent className="mt-auto">
								<Input
									id="confirmPassword"
									type="password"
									name="confirmPassword"
									className="mt-auto"
									value={confirmPassword}
									onChange={handleChange}
									autoComplete="new-password"
									placeholder={t('placeholder.account.confirmPassword', { ns: 'common' })}
									aria-describedby="password-match-status"
									aria-invalid={confirmPassword.length > 0 && !passwordsMatch}
									maxLength={passwordMaxBytes}
									required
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
