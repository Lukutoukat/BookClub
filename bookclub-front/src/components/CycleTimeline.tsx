import HorizontalTimeline from './HorizontalTimeline'
import { Card, CardContent } from '@/components/ui/card'
import { type CycleWithStatus, type CyclePhase } from '@/services/cycle'
import { SectionHeader } from '@/components/SectionHeader'
import { useTranslation } from 'react-i18next'

type CycleTimelineProps = {
    cycle: CycleWithStatus
}

type CycleData = {
    dates: {
        suggest: Date
        voting: Date
        results: Date
    },
    phase : CyclePhase
}

type TimeUnit = 'day' | 'hour' | 'minute' | 'second'

type TimePart = {
    time: number
    unit: TimeUnit
}

type TimeLeft = {
    primary: TimePart
    secondary?: TimePart
}

const SEC_IN_MS = 1000
const MIN_IN_MS = 60 * SEC_IN_MS
const HOUR_IN_MS = 60 * MIN_IN_MS
const DAY_IN_MS = 24 * HOUR_IN_MS
const PHASE_ORDER: CyclePhase[] = ['proposal', 'voting', 'over']

const getCycleData = (cycle: CycleWithStatus): CycleData | null => {
    const { createdAt, proposalEnd, votingEnd, phase} = cycle

    if (!createdAt || !proposalEnd || !votingEnd || !phase) return null

    return {
        dates: {
            suggest: new Date(createdAt),
            voting: new Date(proposalEnd),
            results: new Date(votingEnd)
        },
        phase
    }
}

const getTime = (now: Date, goal: Date): TimeLeft => {
    const currentTime = Math.max(0, goal.getTime() - now.getTime())

    if (currentTime >= DAY_IN_MS) {
        const days = Math.floor(currentTime / DAY_IN_MS)
        const hours = Math.floor((currentTime % DAY_IN_MS) / HOUR_IN_MS)

        return hours > 0
            ? { primary: { unit: 'day', time: days }, secondary: { unit: 'hour', time: hours } }
            : { primary: { unit: 'day', time: days } }
    }
    if (currentTime >= HOUR_IN_MS) {
        const hours = Math.floor(currentTime / HOUR_IN_MS)
        const minutes = Math.floor((currentTime % HOUR_IN_MS) / MIN_IN_MS)

        return minutes > 0
            ? { primary: { unit: 'hour', time: hours }, secondary: { unit: 'minute', time: minutes } }
            : { primary: { unit: 'hour', time: hours } }
    }
    if (currentTime >= MIN_IN_MS) {
        const minutes = Math.floor(currentTime / MIN_IN_MS)
        const seconds = Math.floor((currentTime % MIN_IN_MS) / SEC_IN_MS)

        return seconds > 0
            ? { primary: { unit: 'minute', time: minutes }, secondary: { unit: 'second', time: seconds } }
            : { primary: { unit: 'minute', time: minutes } }
    }
    return { primary: { unit: 'second', time: Math.floor((currentTime % MIN_IN_MS) / SEC_IN_MS) } }
}

const getUnit = (locale: string, unit: TimeUnit, value: number) => {
    return new Intl.NumberFormat(locale, {style: 'unit', unit, unitDisplay: 'long'})
        .formatToParts(value)
        .find(part => part.type === 'unit')?.value ?? unit
}

const clampProgress = (value: number) => Math.min(1, Math.max(0, value))

const getSegmentProgress = (now: Date, from: Date, to: Date) => {
    const span = to.getTime() - from.getTime()
    return span <= 0 ? 1 : clampProgress((now.getTime() - from.getTime()) / span)
}

const getBarProgress = (now: Date, { dates, phase }: CycleData) => {
    if (phase === 'over') return 1
    if (phase === 'proposal') return getSegmentProgress(now, dates.suggest, dates.voting) * 0.5
    return getSegmentProgress(now, dates.voting, dates.results) * 0.5 + 0.5
}

export const CycleTimeline = ({ cycle }: CycleTimelineProps) => {
    const { t, i18n } = useTranslation('pages')

    const timeline = getCycleData(cycle)
    if (!timeline) return null

    const { dates, phase } = timeline
    const language = i18n.resolvedLanguage ?? i18n.language
    const goalDate = phase === 'proposal' ? dates.voting : dates.results

    const now = new Date()
    const { primary, secondary } = getTime(now, goalDate)
    const primaryUnitLabel = getUnit(language, primary.unit, primary.time)
    const secondaryUnitLabel = secondary ? getUnit(language, secondary.unit, secondary.time) : null
    
    const nextPhase = phase === 'proposal' ? t('club.cycle.info.voting.name') : t('club.cycle.info.over.name')
    const phaseNumber = PHASE_ORDER.indexOf(phase)

    const formatDateTime = (date: Date) =>
        `${date.toLocaleDateString('fi')}\n${date.toLocaleTimeString('fi', { hour: '2-digit', minute: '2-digit' })}`

    const cycleProgression = [
        { title: t('club.cycle.info.proposal.name'), date: formatDateTime(dates.suggest) },
        { title: t('club.cycle.info.voting.name'), date: formatDateTime(dates.voting) },
        { title: t('club.cycle.info.over.name'), date: formatDateTime(dates.results) },
    ]

    return (
        <Card data-testid='progress-card' className='mb-6 border-border/60 bg-card/90 shadow-lg shadow-slate-950/5 backdrop-blur'>
            <SectionHeader title={t('club.cycle.info.title')} />
            <CardContent className='px-4'>
                <div className='flex w-full flex-col sm:flex-row justify-normal sm:justify-between mb-6 rounded-3xl bg-accent'>
                    <div className='flex flex-col flex-wrap pt-4 pb-2 sm:py-4 px-6'>
                        <span className='break-words'>
                            {t('club.cycle.info.phaseTitle')}
                        </span>
                        <span className='break-words font-heading text-xl sm:text-2xl mb-2 mt-1 font-medium text-primary-contrast'>
                            {t(`club.cycle.info.${phase}.title`)}
                        </span>
                        <span className='break-words text-muted-foreground'>
                            {t(`club.cycle.info.${phase}.description`)}
                        </span>
                    </div>

                    {phase !== 'over' && (
                        <>
                            <div className='inline sm:hidden border-b-2 border-secondary' />

                            <div className='flex flex-col flex-wrap items-start sm:items-end pt-2 pb-4 sm:py-4 px-6'>
                                <span className='break-words'>
                                    {t('club.cycle.info.timeLeft')}
                                </span>
                                <div className='flex items-center gap-2 mb-2'>
                                    <span className='break-words font-heading text-2xl sm:text-3xl font-medium text-primary-contrast'>
                                        {primary.time}
                                    </span>
                                    <span className='break-words font-heading text-xl sm:text-2xl font-medium text-primary-contrast'>
                                        {primaryUnitLabel}{secondary ? ',' : ''}
                                    </span>
                                    {secondary && (
                                        <>
                                            <span className='break-words font-heading text-2xl sm:text-3xl font-medium text-primary-contrast'>
                                                {secondary.time}
                                            </span>
                                            <span className='break-words font-heading text-xl sm:text-2xl font-medium text-primary-contrast'>
                                                {secondaryUnitLabel}
                                            </span>
                                        </>
                                    )}
                                </div>
                                <span className='break-words text-muted-foreground sm:text-right'>
                                    {t('club.cycle.info.nextPhase', { phase: nextPhase })}
                                </span>
                            </div>
                        </>
                    )}
                </div>

                <div data-testid='timeline' className='overflow-x-auto pt-2'>
                    <div className='min-w-[15rem] px-12'>
                        <HorizontalTimeline steps={cycleProgression} current={phaseNumber} progress={getBarProgress(now, timeline)} />
                    </div>
                </div>
            </CardContent>
        </Card>
    )
}
