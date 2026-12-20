import { useState } from 'react'
import { AxiosError } from 'axios'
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

const RegistrationForm = () => {
	const { t, i18n } = useTranslation('pages')
	const [newUser, setNewUser] = useState<CreateUser>(emptyUser)
	const [confirmPassword, setConfirmPassword] = useState('')
	const [message, setMessage] = useState<string | null>(null)
	const { login } = useLogin()

	const handleChange = (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
		const { name, value } = event.target

		setNewUser((currentUser) => ({
			...currentUser,
			[name]: value
		}))
	}

	const handleConfirmPasswordChange = (event: React.ChangeEvent<HTMLInputElement>) => {
		setConfirmPassword(event.target.value)
	}

	const isValidPassword = (password: string) => {
		return password.length >= 10 && new TextEncoder().encode(password).length <= 72
	}

	const addUser = async (event: React.SyntheticEvent<HTMLFormElement>) => {
		event.preventDefault()

		if (newUser.password !== confirmPassword) {
			setMessage(t('error.validation.passwordMismatch', { ns: 'messages' }))
			return
		}

		if (!isValidPassword(newUser.password)) {
            setMessage(t('user.passwordHint'))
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
		} catch (err: unknown) {
			if (err instanceof AxiosError && err.response?.data) {
				const errorData = err.response.data as Record<string, unknown>
				if (errorData.error && typeof errorData.error === 'string') {
					const errorMessage = errorData.error
					const translationKey = `error.api.registration.${errorMessage}`
					const translatedMessage = i18n.exists(translationKey, {ns: 'messages'})
						? t(translationKey, {ns: 'messages'})
						: t(`error.api.registration.failed`, {ns: 'messages'})
					setMessage(translatedMessage)
				} else {
					setMessage(t('error.api.registrationFailed', { ns: 'messages' }))
				}
			} else if (err instanceof AxiosError) {
				setMessage(t('error.api.registrationFailed', { ns: 'messages' }))
			} else {
				setMessage(t('error.generic.unexpected', { ns: 'messages' }))
			}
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
					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 [&_[data-slot=field]]:gap-2">
						<div className="sm:col-span-2">
							<Field>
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
						</div>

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
									required
									minLength={10}
									maxLength={72}
									title={t('user.passwordHint')}
								/>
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
									onChange={handleConfirmPasswordChange}
									autoComplete="new-password"
									placeholder={t('placeholder.account.confirmPassword', { ns: 'common' })}
									required
									maxLength={72}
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
