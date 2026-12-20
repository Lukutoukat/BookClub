import axios from 'axios'
import { getAuthConfig, getToken, setToken } from './auth'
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
	const token = getToken()
	const response = await axios.patch<{ token: string }>(`${baseUrl}/password`, passwordChange, getAuthConfig())
	if (getToken() === token) {
		setToken(response.data.token)
	}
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
