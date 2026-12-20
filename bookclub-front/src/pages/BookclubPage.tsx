import {useCallback, useEffect, useMemo, useRef, useState} from 'react'
import {useNavigate, useParams, useSearchParams} from 'react-router-dom'
import {usePageTitle} from '@/hooks/usePageTitle'
import {BookclubComponent} from '@/components/BookclubComponent'
import BookList, {type BookListHandle} from '@/components/BookList'
import cycleService, {type CycleWithStatus} from '@/services/cycle'
import bookclubService from '@/services/bookclubs'
import bookclubmembersService from '@/services/bookclubmembers'
import {SuggestBook} from '@/components/SuggestBook'
import CycleHistoryList from '@/components/CycleHistoryList'
import {BookclubMemberList} from '@/components/BookclubMemberList'
import ProposalLimitSettings from '@/components/ProposalLimitSettings'
import {Card, CardContent} from '@/components/ui/card'
import {SectionHeader} from '@/components/SectionHeader'
import {type Tab, TabbedColumn} from '@/components/TabbedColumn.tsx'
import {Skeleton} from "@/components/ui/skeleton.tsx";
import {getErrorMessage} from "@/lib/errorMessage.ts";
import {useNotification} from "@/context/NotificationContext.tsx";
import { useTranslation } from 'react-i18next'
import { ButtonDialog } from '@/components/ButtonDialog'
import { CycleTimeline } from '@/components/CycleTimeline'
import EventList from '@/components/EventList'
import eventService, { type Event } from '@/services/events'
import EventItem from "@/components/events/EventItem.tsx";
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'

/**
 *  HOME TAB
 */
interface HomeTabProps {
	bookclubId: string,
}

const HomeTab = ({bookclubId}: HomeTabProps) => {
	const {t} = useTranslation('pages')
	const {showError} = useNotification()
	const [searchParams] = useSearchParams()
	const isHomeTab = (searchParams.get('tab') ?? 'home') === 'home'

	const [currentCycle, setCurrentCycle] = useState<CycleWithStatus>()
	const [nextEvent, setNextEvent] = useState<Event | null>(null)
	const [loading, setLoading] = useState(true)
	const bookListRef = useRef<BookListHandle>(null)

	useEffect(() => {
		if (!isHomeTab) return

		let cancelled = false
		const fetchHomeData = async () => {
			const [cycleResult, eventResult] = await Promise.allSettled([
				cycleService.getLatestCycle(bookclubId),
				eventService.getNextEvent(bookclubId)
			])

			if (cancelled) return

			if (cycleResult.status === 'fulfilled') {
				setCurrentCycle(cycleResult.value)
			} else {
				showError(getErrorMessage(cycleResult.reason))
			}

			if (eventResult.status === 'fulfilled') {
				setNextEvent(eventResult.value)
			} else {
				showError(getErrorMessage(eventResult.reason))
			}

			setLoading(false)
		}

		void fetchHomeData()

		return () => {
			cancelled = true
		}
	}, [bookclubId, isHomeTab, showError])

	const handleBookAdded = async () => {
		await bookListRef.current?.reload()
	}

	// Return a loading skeleton
	if (loading) {
		return (
			<Skeleton>
				<Card className="h-30"/>
			</Skeleton>
		)
	}

	return (
		<>
			{/* CURRENT CYCLE PROGRESS */}
			{currentCycle && (
				<CycleTimeline cycle={currentCycle}/>
			)}
			
			{/* NEXT EVENT */}
			{nextEvent?.meetingDate && (
                <Card size="sm" className="mb-4">
                    <SectionHeader title={t('club.events.list.nextEvent')}/>
                    <CardContent className="flex flex-col gap-5">
                        <EventItem event={nextEvent} minimal={true} />
                    </CardContent>
                </Card>
            )}

			{/* PROPOSAL PHASE */}
			{currentCycle?.phase === 'proposal' && (
				<>
					<SuggestBook
						onBookAdded={handleBookAdded}
						bookclubId={bookclubId}
						cycle_id={currentCycle.id}
					/>
					<br/>
					<BookList
						ref={bookListRef}
						show="proposedBooks"
						cycleId={currentCycle.id}
						description={t('club.cycle.bookList.suggestedDescription')}
						emptyMessage={t('club.cycle.bookList.empty')}
					/>
				</>
			)}

			{/* VOTING PHASE */}
			{currentCycle?.phase === 'voting' && (
				<>
					<BookList ref={bookListRef} show="votedBooks" cycleId={currentCycle.id} votingSystem={currentCycle.votingSystem}/>
				</>
			)}

			{/* RESULTS PHASE */}
			{currentCycle?.phase === 'over' && (
				<>
					<BookList ref={bookListRef} show="over" cycleId={currentCycle.id}/>
				</>
			)}
		</>)
}


/**
 *  MEMBERS TAB
 */
interface MembersTabProps {
	bookclubId: string
}

const MembersTab = ( {bookclubId} : MembersTabProps ) => {
	const {t} = useTranslation('pages')

	return (
		<>
			{/* CLUB MEMBER LIST */}
			<Card>
				<SectionHeader title={t('club.members.title')}/>
				<CardContent>
					<BookclubMemberList
						bookclubId={bookclubId}
						canManageMembers={false}
						className="member-list"
					/>
				</CardContent>
			</Card>
		</>
	)
}

/**
 *  HISTORY TAB
 */
interface HistoryTabProps {
	bookclubId: string
	isAdmin: boolean
}

const HistoryTab = ( {bookclubId, isAdmin } : HistoryTabProps) => {
	return (
		<>
			<CycleHistoryList bookclubId={bookclubId} canEditCycles={isAdmin} />
		</>
	)
}

/**
 * EVENTS TAB
 */
interface EventsTabProps {
	bookclubId: string
	isAdmin: boolean
	onVoteSaved?: () => void
}

const EventsTab = ( {bookclubId, isAdmin, onVoteSaved } : EventsTabProps) => {
	return (
		<>
			<EventList bookclubId={bookclubId} isAdmin={isAdmin} onVoteSaved={onVoteSaved}/>
		</>
	)
}

/**
 *  SETTINGS TAB
 */
interface SettingsTabProps {
	bookclubId: string
	isAdmin: boolean
}

const SettingsTab = ( {bookclubId, isAdmin } : SettingsTabProps) => {
	const { t } = useTranslation('pages')
	const navigate = useNavigate()
	const { showSuccess, showError } = useNotification()

	const handleClubLeave = async () => {
		try {
			await bookclubmembersService.leaveClub(bookclubId)
			await navigate('/home')
			showSuccess(t('success.leftClub', { ns: 'messages' }))
		} catch {
			showError(t('error.api.leftClub', { ns: 'messages' }))
		}
	}	
	const handleDeletion = async (event: React.SyntheticEvent<HTMLButtonElement>) => {
		event.preventDefault()
		try {
			await bookclubService.remove(bookclubId)
			await navigate('/home', { replace: true })
		} catch {
			showError(t('error.api.deleteClub', { ns: 'messages' }))
		}
	}
	
	return (
		<>
			{isAdmin && (
  <>
    <Card className="card-base">
      <SectionHeader
        title={t('club.settings.manageMembers.title')}
        description={t('club.settings.manageMembers.description')}
      />
      <CardContent>
        <BookclubMemberList
          bookclubId={bookclubId}
          canManageMembers={true}
          className="member-list"
        />
      </CardContent>

      <SectionHeader
        title={t('club.settings.manageCycle.title')}
        description={t('club.settings.manageCycle.description')}
      />
      <CardContent className="card-content">
        <Button asChild className="flex-1 min-w-0">
          <Link to={`/newcycle/${bookclubId}`}>
            {t('actions.manageCycle', { ns: 'common' })}
          </Link>
        </Button>
      </CardContent>

      <ProposalLimitSettings bookclubId={bookclubId} />

      <SectionHeader
        title={t('club.settings.manageClub.title')}
        description={t('club.settings.manageClub.description')}
      />
      <CardContent className="card-content">
        <ButtonDialog
          buttonText={t('actions.deleteClub', { ns: 'common' })}
          buttonOnClick={handleDeletion}
          alertDialogDescription={t('club.settings.deleteWarning')}
          alertDialogContinueText={t('actions.delete', { ns: 'common' })}
          alertDialogText={t('club.settings.deleteQuestion')}
        />
      </CardContent>
    </Card>
  </>
)}
			{!isAdmin && (
				<Card>
					<SectionHeader 
						title={t('club.settings.leaveClub.title')}
						description={t('club.settings.leaveClub.description')}
					/>
					<CardContent>
						<ButtonDialog
							buttonText={t('actions.leaveClub', { ns: 'common' })}
							buttonOnClick={handleClubLeave}
							alertDialogDescription={t('club.settings.leaveClub.warning')}
							alertDialogContinueText={t('actions.leaveClub', { ns: 'common' })}
							alertDialogText={t('club.settings.leaveClub.question')}
						/>
					</CardContent>
				</Card>
			)}
		</>
	)
}

/**
 *  PAGE
 */
const BookclubPage = () => {
	const {t} = useTranslation('pages')
	const { bookclubId } = useParams<{ bookclubId: string }>()
	const [searchParams] = useSearchParams()
	const [bookclubName, setBookclubName] = useState<string>('')
	const [isAdmin, setIsAdmin] = useState(false)
	const [hasUnansweredPoll, setHasUnansweredPoll] = useState(false)
	const { showError } = useNotification()
	const navigate = useNavigate()
	const refreshUnansweredPoll = useCallback(async () => {
		if (!bookclubId) return
		try {
			const result = await eventService.hasUnansweredPoll(bookclubId)
			setHasUnansweredPoll(result)
		} catch (error) {
			showError(getErrorMessage(error))
		}
	}, [bookclubId, showError])

	useEffect(() => {
		const fetchClubName = async () => {
			if (!bookclubId) return

			try {
				const bookclub = await bookclubService.get(bookclubId)
				setBookclubName(bookclub?.name ?? '')
			} catch {
				showError('Unable to fetch club name')
			}
		}

		void fetchClubName()
	}, [bookclubId])

	useEffect(() => {
		const checkAdminStatus = async () => {
			try {
				const memberships = await bookclubmembersService.get()
				const isAdminMember = memberships.some(
					(member) => member.bookclub_id === bookclubId && member.user_role === 0
				)
				setIsAdmin(isAdminMember)
			} catch (error) {
				const errorMessage = getErrorMessage(error)
				showError('Failed to check admin status: ' + errorMessage)
				setIsAdmin(false)
			}
		}

		if (bookclubId) {
			void checkAdminStatus()
			void refreshUnansweredPoll()
		}
	}, [bookclubId, refreshUnansweredPoll, showError])

	const activeTab = searchParams.get('tab') ?? 'home'
	const tabTitles: Record<string, string> = {
		'home': t('labels.home', { ns: 'common' }),
		'events': t('labels.events', { ns: 'common' }),
		'members': t('labels.members', { ns: 'common' }),
		'cycles': t('labels.cycles', { ns: 'common' }),
		'settings': t('labels.settings', { ns: 'common' })
	}
	usePageTitle(tabTitles[activeTab] ?? tabTitles.home, bookclubName)

	// Missing ID parameter
	// -> Redirect to home page
	if (!bookclubId) {
		void navigate('/home')
		return null
	}

	// Create memoized tabs
	const tabs: Tab[] = useMemo<Tab[]>(() =>
		[
			{
				id: 'home',
				label: t('club.tabs.home'),
				content: <HomeTab bookclubId={bookclubId}/>
			},
			{
				id: 'events',
				label: t('club.tabs.events'),
				showNotification: hasUnansweredPoll,
				content: <EventsTab bookclubId={bookclubId} isAdmin={isAdmin} onVoteSaved={refreshUnansweredPoll}
				/>
			},
			{
				id: 'members',
				label: t('club.tabs.members'),
				content: <MembersTab bookclubId={bookclubId}/>
			},
			{
				id: 'cycles',
				label: t('club.tabs.cycles'),
				content: <HistoryTab bookclubId={bookclubId} isAdmin={isAdmin} />
			},
			{
				id: 'settings',
				label: t('club.tabs.settings'),
				content: <SettingsTab bookclubId={bookclubId} isAdmin={isAdmin}/>
			}
		], [bookclubId, isAdmin, hasUnansweredPoll, refreshUnansweredPoll, t])

	return (
		<>
			<BookclubComponent bookclubId={bookclubId} />
			<TabbedColumn tabs={tabs} />
		</>
	)
}

export default BookclubPage
