import { cn } from '@/lib/utils'

interface TimelineStep {
	title: string
	date: string
}

interface TimelineProps {
	steps: TimelineStep[]
	current: number
	progress?: number
}

const HorizontalTimeline = ({ steps, current, progress }: TimelineProps) => {
	const last = steps.length - 1
	const ratio = progress ?? (last > 0 ? current / last : 0)
	const fill = Math.min(Math.max(ratio, 0), 1)
	const firstSegmentFill = Math.min(fill * 2, 1) * 100
	const secondSegmentFill = Math.min(Math.max((fill - 0.5) * 2, 0), 1) * 100

	return (
		<div className="relative flex w-full">
			<div className="absolute top-2 right-[calc(50%+0.5rem)] left-2 h-0.5 -translate-y-1/2 bg-timeline/30">
				<div className="h-full bg-timeline transition-[width]" style={{ width: `${firstSegmentFill}%` }} />
			</div>
			<div className="absolute top-2 right-2 left-[calc(50%+0.5rem)] h-0.5 -translate-y-1/2 bg-timeline/30">
				<div className="h-full bg-timeline transition-[width]" style={{ width: `${secondSegmentFill}%` }} />
			</div>

			{steps.map(({ title, date }, index) => {
				const done = index <= current
				const isFirst = index === 0
				const isLast = index === last

				return (
					<div key={index} className={cn(
                        'flex flex-1 flex-col items-center text-center',
                        isFirst && 'flex-[0.5] items-start',
                        isLast && 'flex-[0.5] items-end'
					)}>
						<div className={cn(
                            'relative z-10 size-4 rounded-full border-2 ring-4 ring-card transition-colors', 
                            done ? 'border-timeline bg-timeline' : 'border-timeline/30 bg-card'
                        )} />

						<div className={cn(
                            'flex flex-col items-center text-center',
                            (isFirst || isLast) && 'w-4 whitespace-nowrap'
                        )}>
							<span className={cn('mt-3 text-[0.82rem] sm:text-sm font-medium', !done && 'text-muted-foreground')}>{title}</span>
							<span className="mt-1 text-xs whitespace-pre-line text-muted-foreground">{date}</span>
						</div>
					</div>
				)
			})}
		</div>
	)
}

export default HorizontalTimeline
