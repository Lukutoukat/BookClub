import { Navigate, useParams } from 'react-router-dom'

const ClubSettingsPage = () => {
	const { bookclubId } = useParams<{ bookclubId: string }>()

	if (!bookclubId) return <Navigate to="/home" replace />
	return <Navigate to={`/club/${bookclubId}?tab=settings`} replace />
}

export default ClubSettingsPage
