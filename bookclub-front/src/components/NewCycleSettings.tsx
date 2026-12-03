import { useTranslation } from 'react-i18next'

import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { SubSectionHeader } from './SubSectionHeader'

export type VotingSystem = 'binary' | 'three-level'

type Props = {
	votingSystem: VotingSystem
	setVotingSystem: (value: VotingSystem) => void
}

export const NewCycleSettings = ({ votingSystem, setVotingSystem }: Props) => {
	const { t } = useTranslation('pages')

	const options: { value: VotingSystem; title: string; description: string }[] = [
		{
			value: 'three-level',
			title: t('newCycleSettings.votingSystem.threeLevel.title'),
			description: t('newCycleSettings.votingSystem.threeLevel.description')
		},
		{
			value: 'binary',
			title: t('newCycleSettings.votingSystem.binary.title'),
			description: t('newCycleSettings.votingSystem.binary.description')
		}
	]

	return (
		<div className="w-full max-w-full space-y-4">
			<SubSectionHeader
				title={t('newCycleSettings.votingSystem.title')}
			/>

			<RadioGroup
				value={votingSystem}
				onValueChange={(value) => {
					if (value === 'binary' || value === 'three-level') {
						setVotingSystem(value)
					}
				}}
				className="grid gap-3 md:grid-cols-2"
			>
				{options.map((option) => {
					const id = `voting-system-${option.value}`
					const isSelected = votingSystem === option.value

					return (
						<Label
							key={option.value}
							htmlFor={id}
							className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-colors sm:p-4 ${
								isSelected
									? 'border-primary bg-primary/5'
									: 'border-border/70 bg-background/60 hover:bg-muted/40'
							}`}
						>
							<RadioGroupItem id={id} value={option.value} className="mt-0.5 shrink-0" />
							<div className="min-w-0 space-y-1">
								<p className="text-sm font-semibold leading-none text-foreground">
									{option.title}
								</p>
								<p className="text-xs leading-relaxed text-muted-foreground">
									{option.description}
								</p>
							</div>
						</Label>
					)
				})}
			</RadioGroup>
		</div>
	)
}