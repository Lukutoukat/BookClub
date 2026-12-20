import axios from 'axios'
import { getAuthConfig } from './auth'
const baseUrl = '/api/bookclubs'

export interface BookClubFields {
	id: string
	name: string
	owner_id?: string
	invite_code?: string
	proposalLimit?: number | null
}

export type BookClub = BookClubFields
export type CreateBookClub = Omit<BookClubFields, 'id'>

const create = (newBookClub: CreateBookClub) => {
	return axios.post<BookClub>(baseUrl, newBookClub, getAuthConfig()).then((res) => res.data)
}

const getAll = () => {
	return axios.get<BookClub[]>(baseUrl, getAuthConfig()).then((res) => res.data)
}

const get = (clubId: string) => {
	return axios.get<BookClub>(`${baseUrl}/${clubId}`, getAuthConfig()).then((res) => res.data).catch(() => undefined)
}

const updateProposalLimit = (clubId: string, proposalLimit: number | null) => {
	return axios.patch<BookClub>(`${baseUrl}/${clubId}/proposal-limit`, { proposalLimit }, getAuthConfig())
		.then((res) => res.data)
}

const remove = (id: string) => axios.delete(`${baseUrl}/${id}`, getAuthConfig())

const refreshCode = (clubId: string) => {
	return axios.post<{ newCode: string }>(`${baseUrl}/${clubId}/refresh-code`, {}, getAuthConfig())
		.then((res) => res.data)
}

export default {
	create,
	get,
	getAll,
	remove,
	updateProposalLimit,
	refreshCode
}
