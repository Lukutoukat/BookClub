import { useNavigate } from 'react-router-dom'

import { type BookClub } from '@/services/bookclubs'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { SectionHeader } from './SectionHeader'
import { useTranslation } from 'react-i18next'

export interface BookClubListHandle {
	reload: () => Promise<void>
}

type Props = {
	bookClubs: BookClub[]
	isLoading: boolean
	errorMessage: string | null
}

const BookClubItem = ({ bookClub }: { bookClub: BookClub }) => {
	const navigate = useNavigate()

	const handleClick = () => {
		void navigate(`/club/${bookClub.id}`)
	}

	return (
		<Button onClick={handleClick} variant="ghost" className="w-full justify-start h-auto px-0 hover:bg-transparent dark:hover:bg-transparent">
			<Card className="w-full border-border bg-accent/50 hover:bg-accent/70 hover:ring-1 hover:ring-input dark:hover:ring-border shadow-sm transition-all cursor-pointer">
				<CardContent className="card-content">
					<h2 className="text-lg font-semibold text-foreground/90">{bookClub.name}</h2>
				</CardContent>
			</Card>
		</Button>
	)
}

const BookClubList = ({ bookClubs, isLoading, errorMessage }: Props) => {
	const { t } = useTranslation('pages')
	const clubCount = bookClubs.length
	const description = t('home.clubs.count', { count: clubCount })

	if (isLoading) {
		return (
			<Card className="card-base">
				<SectionHeader title={t('home.clubs.title')} description={description} />
				<CardContent className="card-content">
					<div className="text-sm text-muted-foreground text-center py-6">
						{t('neutral.loadingClubs', { ns: 'messages' })}
					</div>
				</CardContent>
			</Card>
		)
	}

	if (errorMessage) {
		return (
			<Card className="card-base">
				<SectionHeader title={t('home.clubs.title')} description={description} />
				<CardContent className="card-content">
					<div className="rounded-2xl form-error">
						{errorMessage}
					</div>
				</CardContent>
			</Card>
		)
	}

	if (bookClubs.length === 0) {
		return (
			<Card className="card-base">
				<SectionHeader title={t('home.clubs.title')} description={description} />
				<CardContent className="card-content">
					<div className="text-sm text-muted-foreground text-center py-6">{t('home.clubs.empty')}</div>
				</CardContent>
			</Card>
		)
	}

	return (
		<Card className="card-base">
			<SectionHeader title={t('home.clubs.title')} description={description} />
			<CardContent className="card-content">
				<div className="space-y-4">
					{bookClubs.map((club: BookClub) => (
						<BookClubItem key={club.id} bookClub={club} />
					))}
				</div>
			</CardContent>
		</Card>
	)
}

export default BookClubList
