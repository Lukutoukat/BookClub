import axios from 'axios'
import {getAuthConfig} from '@/services/auth'
import {type ResultBook} from '@/types'

const baseUrl = '/api/results'

const getResults = (cycleId: string) => {
	return axios
		.get<ResultBook[]>(`${baseUrl}/${cycleId}`, getAuthConfig())
		.then((res) => res.data)
}

const getWinner = (cycleId: string) => {
	return axios
		.get<ResultBook>(`${baseUrl}/${cycleId}/winner`, getAuthConfig())
		.then((res) => res.data)
}

export default { getResults, getWinner }
