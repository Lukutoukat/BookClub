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
	createdAt?: Date
	proposalEnd?: Date
	votingEnd?: Date
	votingSystem?: string
	phase?: CyclePhase
}

export type Cycle = CycleFields
export type CreateCycle = Omit<CycleFields, 'id'>
export type UpdateCycle = Pick<CycleFields, 'proposalEnd' | 'votingEnd' | 'votingSystem'>
export type CyclePhase = 'proposal' | 'voting' | 'over'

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

			let phase: 'proposal' | 'voting' | 'over' = 'proposal'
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

export default { create, update, getLatestCycle, getClubCycles }
