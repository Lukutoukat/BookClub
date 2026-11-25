import axios from 'axios'
import { getAuthConfig } from '@/services/auth'

const baseUrl = '/api/cycles'

export interface CycleFields {
	id: string
	bookclub_id?: string
	createdAt?: Date
	proposalEnd?: Date
	votingEnd?: Date
	votingSystem?: string
}

export interface CycleWithStatus {
	id: string
	bookclub_id?: string
	proposalEnd?: Date
	votingEnd?: Date
	votingSystem?: string
	phase?: string
}

export type Cycle = CycleFields
export type CreateCycle = Omit<CycleFields, 'id'>
export type UpdateCycle = Pick<CycleFields, 'proposalEnd' | 'votingEnd' | 'votingSystem'>

const getClubCycles = (bookclubId: string) => {
	return axios
		.get<Cycle[]>(`${baseUrl}/${bookclubId}`,getAuthConfig())
		.then((res) => res.data)
}

const getLatestCycle = (bookclubId: string) => {
	return axios
		.get<CycleWithStatus | null>(`${baseUrl}/latest/${bookclubId}`,getAuthConfig())
		.then((res) => {
			const cycle = res.data
			if (!cycle) {
				return undefined
			}
			const now = new Date()

			let phase = 'proposal'
			if (cycle.proposalEnd && new Date(cycle.proposalEnd) < now) {
				phase = 'voting'
			}
			if (cycle.votingEnd && new Date(cycle.votingEnd) < now) {
				phase = 'over'
			}
			return { ...cycle, phase }
		}
	)	
}

const endLatestCyclePhase = (bookclubId: string) => {
	return axios
		.get<CycleWithStatus[]>(`${baseUrl}/latest/${bookclubId}`,getAuthConfig())
		.then((res) => {
			const cycle = res.data[0]
			const now = new Date()

			console.log(cycle)

			const proposalEnd = cycle.proposalEnd ? new Date(cycle.proposalEnd) : null
			const votingEnd = cycle.votingEnd ? new Date(cycle.votingEnd) : null

			const phase =
			votingEnd && votingEnd < now
				? 'over'
				: proposalEnd && proposalEnd < now
				? 'voting'
				: 'proposal'

			const payload =
			phase === 'proposal' && proposalEnd && proposalEnd > now
				? { proposalEnd: now }
				: phase === 'voting' && votingEnd && votingEnd > now
				? { votingEnd: now }
				: null

			console.log('endPhase check:', { phase, proposalEnd, votingEnd, now, payload })
			if (!payload) {
			return
			}

			const { data } = axios.put<Cycle>(
			`${baseUrl}/${cycle.id}`,
			payload,
			getAuthConfig()
			)

			return data
		}
	)
}

const create = (cycle: CreateCycle) => {
	return axios
		.post<Cycle>(baseUrl, cycle, getAuthConfig())
		.then((res) => res.data)
}

const update = (cycleId: string, changes: UpdateCycle) => {
	return axios
		.put<Cycle>(`${baseUrl}/${cycleId}`, changes, getAuthConfig())
		.then((res) => res.data)
}

export default { create, update, getLatestCycle, endLatestCyclePhase, getClubCycles }
