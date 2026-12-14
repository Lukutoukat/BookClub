import { useEffect, useState } from 'react'
import { Pencil } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useNotification } from '@/context/NotificationContext'
import { getErrorMessage } from '@/lib/errorMessage'
import eventService, { type Event } from '@/services/events'
import { useTranslation } from 'react-i18next'

interface EditEventProps {
    event: Event
    onUpdated: () => void
}

interface PollOptionInput {
    id?: string
    date: string
    originalDateTime?: string
}

const toDateTimeLocal = (date: string) =>
    new Date(new Date(date).getTime() - new Date(date).getTimezoneOffset() * 60_000)
        .toISOString()
        .slice(0, 16)

const toPollOptionInput = (option: { id: string; date: string }): PollOptionInput => ({
    id: option.id,
    date: toDateTimeLocal(option.date),
    originalDateTime: option.date
})

const EditEvent = ({ event, onUpdated }: EditEventProps) => {
    const { t } = useTranslation('pages')
    const { t: tc } = useTranslation('common')
    const { showError, showSuccess } = useNotification()
    const [open, setOpen] = useState(false)
    const [title, setTitle] = useState(event.title)
    const [description, setDescription] = useState(event.description ?? '')
    const [meetingDate, setMeetingDate] = useState(
        event.meetingDate ? toDateTimeLocal(event.meetingDate) : ''
    )
    const [pollEndsAt, setPollEndsAt] = useState(
        event.poll ? toDateTimeLocal(event.poll.endsAt) : ''
    )
    const [pollOptions, setPollOptions] = useState<PollOptionInput[]>(
        event.poll?.options.map(toPollOptionInput) ?? []
    )

    const canEditPoll = Boolean(
        event.poll &&
        !event.meetingDate &&
        new Date(event.poll.endsAt).getTime() > Date.now()
    )
    const pollEndIsValid = pollEndsAt !== '' && new Date(pollEndsAt).getTime() > Date.now()
    const enteredPollOptions = pollOptions.filter(option => option.date !== '')
    const pollOptionsAreValid = enteredPollOptions.every(option =>
        new Date(option.date).getTime() > new Date(pollEndsAt).getTime()
    ) &&
        new Set(enteredPollOptions.map(option => new Date(option.date).getTime())).size === enteredPollOptions.length
    const pollOptionsAreComplete = pollOptions.length >= 2 &&
        pollOptions.every(option => option.date !== '')

    useEffect(() => {
        if (!open) return

        setTitle(event.title)
        setDescription(event.description ?? '')
        setMeetingDate(event.meetingDate ? toDateTimeLocal(event.meetingDate) : '')
        setPollEndsAt(event.poll ? toDateTimeLocal(event.poll.endsAt) : '')
        setPollOptions(event.poll?.options.map(toPollOptionInput) ?? [])
    }, [event, open])

    const handleUpdate = async () => {
        try {
            await eventService.update(event.id, {
                title: title.trim(),
                description: description.trim() || null,
                ...(event.poll
                    ? canEditPoll
                        ? {
                            poll: {
                                endsAt: pollEndsAt === toDateTimeLocal(event.poll.endsAt)
                                    ? event.poll.endsAt
                                    : new Date(pollEndsAt).toISOString(),
                                options: pollOptions.map(option => ({
                                    ...(option.id ? { id: option.id } : {}),
                                    date: option.originalDateTime &&
                                        option.date === toDateTimeLocal(option.originalDateTime)
                                        ? option.originalDateTime
                                        : new Date(option.date).toISOString()
                                }))
                            }
                        }
                        : {}
                    : { meetingDate: new Date(meetingDate).toISOString() })
            })
            showSuccess(t('club.events.edit.success'))
            setOpen(false)
            onUpdated()
        } catch (error) {
            showError(getErrorMessage(error))
        }
    }

    const isFormValid = title.trim() !== '' &&
        (event.poll !== null || meetingDate !== '') &&
        (!canEditPoll || (pollEndIsValid && pollOptionsAreValid && pollOptionsAreComplete))

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label={tc('actions.edit')}
                    title={tc('actions.edit')}
                >
                    <Pencil className="h-4 w-4" />
                </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[calc(100vh-2rem)] overflow-auto">
                <DialogHeader>
                    <DialogTitle>{t('club.events.edit.title')}</DialogTitle>
                    <DialogDescription>{t('club.events.edit.dialogDescription')}</DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor={`event-title-${event.id}`}>{t('club.events.create.name')}</Label>
                        <Input
                            id={`event-title-${event.id}`}
                            value={title}
                            onChange={e => setTitle(e.target.value)}
                        />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor={`event-description-${event.id}`}>{t('club.events.create.description')}</Label>
                        <Textarea
                            id={`event-description-${event.id}`}
                            value={description}
                            onChange={e => setDescription(e.target.value)}
                        />
                    </div>
                    {event.poll === null && (
                        <div className="space-y-2">
                            <Label htmlFor={`event-date-${event.id}`}>{t('club.events.create.meetingDate')}</Label>
                            <Input
                                id={`event-date-${event.id}`}
                                type="datetime-local"
                                value={meetingDate}
                                onChange={e => setMeetingDate(e.target.value)}
                            />
                        </div>
                    )}
                    {canEditPoll && (
                        <div className="space-y-4">
                            {pollOptions.map((option, index) => (
                                <div key={option.id ?? index} className="space-y-2">
                                    <Label htmlFor={`event-option-${event.id}-${index}`}>
                                        {t('club.events.create.option', { number: index + 1 })}
                                    </Label>
                                    <div className="flex items-center gap-2">
                                        <Input
                                            id={`event-option-${event.id}-${index}`}
                                            type="datetime-local"
                                            value={option.date}
                                            onChange={e => setPollOptions(pollOptions.map((current, optionIndex) =>
                                                optionIndex === index ? { ...current, date: e.target.value } : current
                                            ))}
                                        />
                                        {pollOptions.length > 2 && (
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="icon"
                                                aria-label={t('club.events.create.removeOption')}
                                                onClick={() => setPollOptions(pollOptions.filter((_, optionIndex) => optionIndex !== index))}
                                            >
                                                <span className="text-xl font-bold">-</span>
                                            </Button>
                                        )}
                                    </div>
                                </div>
                            ))}
                            <div className="space-y-2">
                                <Label htmlFor={`poll-ends-at-${event.id}`}>{t('club.events.create.pollEndsAt')}</Label>
                                <Input
                                    id={`poll-ends-at-${event.id}`}
                                    type="datetime-local"
                                    value={pollEndsAt}
                                    onChange={e => setPollEndsAt(e.target.value)}
                                />
                                {!pollEndIsValid && (
                                    <p className="text-sm text-destructive" role="alert">
                                        {t('club.events.create.pollEndInPast')}
                                    </p>
                                )}
                                {pollEndIsValid && !pollOptionsAreValid && (
                                    <p className="text-sm text-destructive" role="alert">
                                        {t('club.events.create.invalidPollDates')}
                                    </p>
                                )}
                            </div>
                            <div className="flex justify-end">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    aria-label={t('club.events.create.addOption')}
                                    onClick={() => setPollOptions([...pollOptions, { date: '' }])}
                                >
                                    <span className="text-xl font-bold">+</span>
                                </Button>
                            </div>
                        </div>
                    )}
                    <div className="flex justify-end gap-2">
                        <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                            {tc('actions.cancel')}
                        </Button>
                        <Button type="button" disabled={!isFormValid} onClick={() => void handleUpdate()}>
                            {t('club.events.edit.save')}
                        </Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    )
}

export default EditEvent
