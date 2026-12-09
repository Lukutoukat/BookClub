import { useState, type ChangeEvent, type SubmitEventHandler } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import bookclubService, { type CreateBookClub } from '@/services/bookclubs'
import { SectionHeader } from './SectionHeader'
// import bookclubmembersService from '@/services/bookclubmembers'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Field, FieldLabel, FieldContent } from '@/components/ui/field'

const emptyBookclub: CreateBookClub = {
	name: '',
	owner_id: '0'
}

const BookclubForm = () => {
	const { t } = useTranslation('pages')
	const [newBookclub, setNewBookclub] = useState<CreateBookClub>(emptyBookclub)
	const [errors, setErrors] = useState<string[]>([])
	const navigate = useNavigate()

	const handleChange = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>): void => {
		const { name, value } = event.target
		setNewBookclub((currentBookclub) => ({
			...currentBookclub,
			[name]: value
		}))
		// Clear errors when user starts typing
		if (errors.length > 0) {
			setErrors([])
		}
	}

	const addBookclub: SubmitEventHandler<HTMLFormElement> = async (event) => {
		event.preventDefault()
		try {
			const created = await bookclubService.create(newBookclub)
			setNewBookclub(emptyBookclub)
			setErrors([])
			void navigate(`/club/${created.id}`)
		} catch (error) {
			const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred'
			setErrors([`Failed to create book club: ${errorMessage}`])
		}
	}
	return (
		<Card className="card-base">
			<SectionHeader title={t('createClub.form.title')} description="" />

			<CardContent className="card-content">
				{errors.length > 0 && (
					<div className="rounded-2xl form-error">
						{errors.map((error, idx) => (
							<div key={idx}>{error}</div>
						))}
					</div>
				)}
				<form onSubmit={addBookclub} className="card-form">
					<div className="form-grid">
						<div className="sm:col-span-2">
							<Field>
								<FieldLabel htmlFor="name">{t('createClub.form.fieldLabel')}</FieldLabel>
								<FieldContent>
									<Input
										id="name"
										name="name"
										value={newBookclub.name}
										onChange={handleChange}
										autoComplete="name"
										placeholder={t('placeholder.misc.clubName', { ns: 'common' })}
										required
									/>
								</FieldContent>
							</Field>
						</div>
					</div>

					<div className="flex flex-col gap-4 pt-4 sm:flex-row sm:items-center sm:justify-between sm:pt-4">
						<p className="text-xs text-muted-foreground">
							{t('createClub.form.hint')}
						</p>
						<Button type="submit" size="lg" className="button-full-sm-auto">
							{t('actions.create', { ns: 'common' })}
						</Button>
					</div>
				</form>
			</CardContent>
		</Card>
	)
}

export default BookclubForm
