import axios from 'axios'
import { getAuthConfig } from './auth'
const baseUrl = '/api/bookclubs'

export interface BookClubFields {
	id: string
	name: string
	owner_id?: string
	invite_code?: string
}

export type BookClub = BookClubFields
export type CreateBookClub = Omit<BookClubFields, 'id'>

const create = (newBookClub: CreateBookClub) => {
	return axios
		.post<BookClub>(baseUrl, newBookClub, getAuthConfig())
		.then((res) => res.data)
}

/**
 * Get all clubs the current user is a part of
 */
const getAll = () => {
	return axios.get<BookClub[]>(baseUrl, getAuthConfig()).then((res) => res.data);
}

/**
 * Get a single club by its ID
 */
const get = (clubId: string) => {
	return axios
		.get<BookClub>(baseUrl + '/' + clubId, getAuthConfig())
		.then((res) => res.data)
		.catch(() => undefined)
}

const remove = (id: string) => {
	return axios
		.delete(`${baseUrl}/${id}`, getAuthConfig())
}

/**
 * Refresh the invite code of a club.
 */
const refreshCode = (clubId: string) => {
	return axios
		.post<{newCode: string}>(baseUrl + '/' + clubId + '/refresh-code', {}, getAuthConfig())
		.then((res) => res.data)
}

export default {
	create,
	get,
	getAll,
	remove,
	refreshCode
}
