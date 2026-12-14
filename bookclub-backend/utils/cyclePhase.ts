export type CyclePhase = 'proposal' | 'voting' | 'over'

type CycleDates = {
	proposalEnd: Date | string | null
	votingEnd: Date | string | null
}

export const getCyclePhase = (cycle: CycleDates, now = new Date()): CyclePhase => {
	if (cycle.votingEnd && new Date(cycle.votingEnd) <= now) {
		return 'over'
	}
	if (cycle.proposalEnd && new Date(cycle.proposalEnd) <= now) {
		return 'voting'
	}
	return 'proposal'
}

export const parseCycleDate = (value: unknown): Date | null => {
	if (value instanceof Date) {
		return Number.isNaN(value.getTime()) ? null : value
	}
	if (typeof value !== 'string' || value.trim() === '') {
		return null
	}
	const date = new Date(value)
	return Number.isNaN(date.getTime()) ? null : date
}