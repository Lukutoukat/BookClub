type Props = {
	title: string
	description?: string
	className?: string
}

export const SubSectionHeader = ({ title, description, className = '' }: Props) => (
	<div className={className}>
		<h3 className="text-base font-semibold leading-none tracking-tight text-foreground">
			{title}
		</h3>
		{description && (
			<p className="mt-1.5 text-sm text-muted-foreground">
				{description}
			</p>
		)}
	</div>
)