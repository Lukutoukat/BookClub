import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import eventService from '@/services/events'
import { useNotification } from '@/context/NotificationContext'
import { getErrorMessage } from '@/lib/errorMessage'
import { useTranslation } from 'react-i18next'
import {
    DateTimePicker,
    getDateTimeLocalTime,
    updateDateTimeLocal
} from '@/components/DateTimePicker'

interface CreateEventProps {
    bookclubId: string,
    onCreated: () => void
}

const CreateEvent = ({ bookclubId, onCreated }: CreateEventProps) => {
    const { t } = useTranslation('pages')
    const { showError, showSuccess } = useNotification()
    const requiredLabelClass = "after:ml-0.5 after:text-dangerous after:content-['*']"
    const [ title, setTitle ] = useState('')
    const [ description, setDescription ] = useState('')
    const [ meetingDate, setMeetingDate ] = useState('')
    const [ isPoll, setIsPoll ] = useState(false)
    const [ pollOptions, setPollOptions ] = useState<string[]>(['', ''])
    const [ pollEndsAt, setPollEndsAt ] = useState('')
    const pollTimeLabel = t('newCycleSettings.date.phaseEndTime')
    const pollSaveLabel = t('actions.save', { ns: 'common', defaultValue: 'Save' })

    const isPollEndValid = pollEndsAt !== '' && new Date(pollEndsAt).getTime() > Date.now()
    const isMeetingDateValid = meetingDate !== '' && new Date(meetingDate).getTime() > Date.now()
    const arePollOptionsValid = pollOptions.every(option => option !== '' && new Date(option).getTime() > new Date(pollEndsAt).getTime())
    const isPollEndInPast = pollEndsAt !== '' && new Date(pollEndsAt).getTime() <= Date.now()
    const isMeetingDateInPast = meetingDate !== '' && !isMeetingDateValid
    const hasInvalidPollDates = pollEndsAt !== '' && 
        pollOptions.some(option => 
            option !== '' && 
            new Date(option).getTime() <= new Date(pollEndsAt).getTime()
        )

    const handleCreate = async () => {
        if (isPoll && !(new Date(pollEndsAt).getTime() > Date.now())) {
            showError(t('club.events.create.pollEndInPast'))
            return
        }
        if (!isPoll && !(new Date(meetingDate).getTime() > Date.now())) {
            showError(t('club.events.create.meetingDateInPast'))
            return
        }

        try {
            if (isPoll) {
                await eventService.create({
                    bookclub_id: bookclubId,
                    title: title.trim(),
                    description: description.trim() || undefined,
                    poll: {
                        endsAt: new Date(pollEndsAt).toISOString(),
                        dates: pollOptions.map(option => new Date(option).toISOString())
                    }
                })
            } else {
                await eventService.create({
                    bookclub_id: bookclubId,
                    title: title.trim(),
                    description: description.trim() || undefined,
                    meetingDate: new Date(meetingDate).toISOString()
                })
            }

            setTitle('')
            setDescription('')
            setMeetingDate('')
            setIsPoll(false)
            setPollOptions(['', ''])
            setPollEndsAt('')
            showSuccess(t('club.events.create.success'))
            onCreated()

        } catch (error) {
            showError(getErrorMessage(error))
        }
    }

    return (
        <div className="space-y-4">
            <h3 className="font-semibold">{t('club.events.create.title')}</h3>
            <div className="space-y-2">
                <Label htmlFor="event-title" className={requiredLabelClass}>
                    {t('club.events.create.name')}
                </Label>
                <Input
                    id="event-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={t('club.events.create.namePlaceholder')}
                />
            </div>
            <div className="space-y-2">
                <Label htmlFor="event-description">{t('club.events.create.description')}</Label>
                <Textarea
                    id="event-description"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={t('club.events.create.descriptionPlaceholder')}
                />
            </div>
            <div className="flex items-center space-x-2">
                <Input
                    id="event-poll"
                    type="checkbox"
                    checked={isPoll}
                    onChange={(e) => setIsPoll(e.target.checked)}
                    className="w-4 h-4 accent-primary"
                />
                <Label htmlFor="event-poll">{t('club.events.create.createPoll')}</Label>
            </div>
            {!isPoll && (
                <div className="space-y-2">
                    <Label htmlFor="event-date" className={requiredLabelClass}>
                        {t('club.events.create.meetingDate')}
                    </Label>
                    <DateTimePicker
                        id="event-date"
                        title={t('club.events.create.meetingDate')}
                        selectedDate={meetingDate ? new Date(meetingDate) : undefined}
                        timeValue={getDateTimeLocalTime(meetingDate)}
                        timeId="event-date-time"
                        timeLabel={pollTimeLabel}
                        saveLabel={pollSaveLabel}
                        isDateDisabled={date => date < new Date(new Date().setHours(0, 0, 0, 0))}
                        onDateSelect={date => setMeetingDate(updateDateTimeLocal(meetingDate, date))}
                        onTimeChange={time => setMeetingDate(updateDateTimeLocal(
                            meetingDate,
                            meetingDate ? new Date(meetingDate) : undefined,
                            time
                        ))}
                    />
                    {isMeetingDateInPast && (
                        <p className="text-sm text-dangerous" role="alert">
                            {t('club.events.create.meetingDateInPast')}
                        </p>
                    )}
                </div>
            )}
            {isPoll && (
                <div className="space-y-2">
                    <div className="space-y-2">
                        <Label htmlFor="poll-ends-at" className={requiredLabelClass}>
                            {t('club.events.create.pollEndsAt')}
                        </Label>
                        <DateTimePicker
                            id="poll-ends-at"
                            title={t('club.events.create.pollEndsAt')}
                            selectedDate={pollEndsAt ? new Date(pollEndsAt) : undefined}
                            timeValue={getDateTimeLocalTime(pollEndsAt)}
                            timeId="poll-ends-at-time"
                            timeLabel={pollTimeLabel}
                            saveLabel={pollSaveLabel}
                            isDateDisabled={date => date < new Date(new Date().setHours(0, 0, 0, 0))}
                            onDateSelect={(date) => setPollEndsAt(updateDateTimeLocal(pollEndsAt, date))}
                            onTimeChange={(time) => setPollEndsAt(updateDateTimeLocal(
                                pollEndsAt,
                                pollEndsAt ? new Date(pollEndsAt) : undefined,
                                time
                            ))}
                        />
                        {!pollEndsAt && (
                            <p className="text-sm text-dangerous" role="alert">
                                {t('club.events.create.pollEndRequired')}
                            </p>
                        )}
                        {isPollEndInPast && (
                            <p className="text-sm text-dangerous" role="alert">{t('club.events.create.pollEndInPast')}</p>
                        )}
                        {hasInvalidPollDates && (
                            <p className="text-sm text-dangerous" role="alert">{t('club.events.create.invalidPollDates')}</p>
                        )}
                    </div>
                    {pollOptions.map((option, index) => (
                        <div key={index} className="space-y-2">
                            <Label htmlFor={`poll-option-${index}`} className={requiredLabelClass}>
                                {t('club.events.create.option', { number: index + 1 })}
                            </Label>
                            <div className="flex items-center gap-2">
                                <div className="min-w-0 flex-1">
                                    <DateTimePicker
                                        id={`poll-option-${index}`}
                                        title={t('club.events.create.option', { number: index + 1 })}
                                        selectedDate={option ? new Date(option) : undefined}
                                        timeValue={getDateTimeLocalTime(option)}
                                        timeId={`poll-option-time-${index}`}
                                        timeLabel={pollTimeLabel}
                                        saveLabel={pollSaveLabel}
                                        isDateDisabled={date =>
                                            date < new Date(new Date().setHours(0, 0, 0, 0)) ||
                                            (pollEndsAt !== '' && date < new Date(
                                                new Date(pollEndsAt).setHours(0, 0, 0, 0)
                                            ))
                                        }
                                        onDateSelect={(date) => {
                                            const updatedOptions = [...pollOptions]
                                            updatedOptions[index] = updateDateTimeLocal(option, date)
                                            setPollOptions(updatedOptions)
                                        }}
                                        onTimeChange={(time) => {
                                            const updatedOptions = [...pollOptions]
                                            updatedOptions[index] = updateDateTimeLocal(
                                                option,
                                                option ? new Date(option) : undefined,
                                                time
                                            )
                                            setPollOptions(updatedOptions)
                                        }}
                                    />
                                </div>
                                {pollOptions.length > 2 && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="icon"
                                        className="shrink-0"
                                        aria-label={t('club.events.create.removeOption')}
                                        onClick={() => {
                                            setPollOptions(pollOptions.filter((_, i) => i !== index))
                                        }}
                                    >
                                        <span className="text-xl font-bold">-</span>
                                    </Button>
                                )}
                            </div>
                            {!option && (
                                <p className="text-sm text-dangerous" role="alert">
                                    {t('club.events.create.pollOptionRequired')}
                                </p>
                            )}
                        </div>
                    ))}
                    <div className="flex justify-end">
                    <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => setPollOptions([...pollOptions, ''])}
                        aria-label={t('club.events.create.addOption')}
                    >
                        <span className="text-xl font-bold">+</span>
                    </Button>
                    </div>
                </div>
            )}
            <div className="flex justify-end">
                <Button
                    type="button"
                    onClick={handleCreate}
                    disabled={!title.trim() ||
                        (isPoll ? !isPollEndValid || !arePollOptionsValid : !isMeetingDateValid)}
                >
                    {t('club.events.create.title')}
                </Button>
            </div>
        </div>
    )
}

export default CreateEvent