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

	const handleChange = (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
		const { name, value } = event.target

		// Reset error once password is valid
		if (name === 'password') {
			if (isValidPassword(value)) {
				setMessage(null)
			}
		}

		setNewUser((currentUser) => ({
			...currentUser,
			[name]: value
		}))
	}

	const handleConfirmPasswordChange = (event: React.ChangeEvent<HTMLInputElement>) => {
		setConfirmPassword(event.target.value)
	}

	const handlePasswordBlur = (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
		const {name, value} = event.target

		if (name === 'password') {
			if (!isValidPassword(value)) {
				setMessage(t('user.passwordHint'))
			} else {
				setMessage(null)
			}
		}

		if (name === 'confirmPassword') {
			if (newUser.password !== value) {
				setMessage(t('error.validation.passwordMismatch', {ns: 'messages'}))
			}
		}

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
			showSuccess(t('success.register', { ns: 'messages' }))
			await navigate('/login')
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
									onChange={handleConfirmPasswordChange}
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
