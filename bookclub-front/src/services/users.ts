import axios from 'axios'
import { getAuthConfig } from './auth'
const baseUrl = '/api/users'

export type CreateUser = {
	email: string
	name: string
	password: string
}

export type CreateUserResponse = { id: string }

export type PasswordChangeRequest = {
	currentPassword: string
	newPassword: string
}

const create = async (newUser: CreateUser) => {
	const response = await axios.post<CreateUserResponse>(baseUrl, newUser)
	return response.data
}

const changePassword = async (passwordChange: PasswordChangeRequest): Promise<void> => {
	await axios.patch(`${baseUrl}/password`, passwordChange, getAuthConfig())
}

/**
 * Requests the immediate deletion of the currently logged in account.
 */
const requestDeletion = async (): Promise<boolean> => {
	const response = await axios.delete(baseUrl, { ...getAuthConfig(), timeout: 5000 })
	return response.status === 200
}

export default {
	create,
	changePassword,
	requestDeletion
}
