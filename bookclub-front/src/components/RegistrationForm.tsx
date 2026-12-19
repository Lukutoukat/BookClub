import { useState } from 'react'
import { AxiosError } from 'axios'
import userService, { type CreateUser } from '@/services/users'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldLabel, FieldContent, FieldDescription } from '@/components/ui/field'
import { useNavigate } from 'react-router-dom'
import { useNotification } from '@/context/NotificationContext'
import { useTranslation } from 'react-i18next'

const emptyUser: CreateUser = {
	email: '',
	name: '',
	password: ''
}

const passwordLength = 10

const isValidPassword = (password: string) => {
	return password.length >= passwordLength
}

const RegistrationForm = () => {
	const { t, i18n } = useTranslation('pages')
	const [newUser, setNewUser] = useState<CreateUser>(emptyUser)
	const [confirmPassword, setConfirmPassword] = useState('')
	const [message, setMessage] = useState<string | null>(null)
	const navigate = useNavigate()
	const { showSuccess } = useNotification()

	const messages = {
		passwordHint: t('user.passwordHint'),
		passwordMismatch: t('error.validation.passwordMismatch', {ns: 'messages'}),
		registrationFailed: t('error.api.registrationFailed', {ns: 'messages'}),
		unexpected: t('error.generic.unexpected', {ns: 'messages'})
	}

	const handleChange = (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
		const { name, value } = event.target

		if (name === 'confirmPassword') {
			setConfirmPassword(value)
			return
		}

		// Reset error once password becomes valid
		if (name === 'password' && isValidPassword(value)) {
			setMessage(null)
		}

		setNewUser((currentUser) => ({
			...currentUser,
			[name]: value
		}))
	}

	const handlePasswordBlur = (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
		const {name, value} = event.target

		if (name === 'password') {
			setMessage(isValidPassword(value) ? null : messages.passwordHint)
		}

		if (name === 'confirmPassword' && newUser.password !== value) {
			setMessage(messages.passwordMismatch)
		}
	}

	const getValidationError = (): string | null => {
		if (!isValidPassword(newUser.password)) return messages.passwordHint
		if (newUser.password !== confirmPassword) return messages.passwordMismatch
		return null
	}

	const getApiErrorMessage = (err: unknown): string => {
		if (!(err instanceof AxiosError)) return messages.unexpected

		const error = (err.response?.data as Record<string, unknown> | undefined)?.error
		if (typeof error !== 'string') return messages.registrationFailed

		const key = `error.api.registration.${error}`
		return i18n.exists(key, {ns: 'messages'})
			? t(key, {ns: 'messages'})
			: t('error.api.registration.failed', {ns: 'messages'})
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
			showSuccess(t('success.register', { ns: 'messages' }))
			await navigate('/login')
		} catch (error: unknown) {
			setMessage(getApiErrorMessage(error))
		}
	}

	return (
		<Card className="card-base">
			<CardHeader className='card-header'>
				<CardTitle className='text-xl sm:text-2xl'>{t('user.registerTitle')}</CardTitle>
				<CardDescription className='text-sm sm:text-base'>{t('user.registerDescription')}</CardDescription>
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

						<Field className="sm:col-span-2">
							<FieldLabel htmlFor="name">{t('user.username')}</FieldLabel>
							<FieldContent>
								<Input
									id="name"
									name="name"
									value={newUser.name}
									onChange={handleChange}
									autoComplete="name"
									placeholder={t('user.username')}
									required
								/>
							</FieldContent>
						</Field>

						<Field>
							<FieldLabel htmlFor="password">{t('user.password')}</FieldLabel>
							<FieldDescription>{t('user.passwordHint')}</FieldDescription>
							<FieldContent className="mt-auto">
								<Input
									id="password"
									type="password"
									name="password"
									className="mt-auto"
									value={newUser.password}
									onChange={handleChange}
									onBlur={handlePasswordBlur}
									autoComplete="new-password"
									placeholder={t('placeholder.account.password', { ns: 'common' })}
									required
									title={t('user.passwordHint')}
								/>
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
									onBlur={handlePasswordBlur}
									autoComplete="new-password"
									placeholder={t('placeholder.account.confirmPassword', { ns: 'common' })}
									required
								/>
							</FieldContent>
						</Field>
					</div>

					{message && (
						<div className="rounded-2xl form-error">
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
