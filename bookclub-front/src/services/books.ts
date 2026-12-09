import type {CreateSavedBook, SavedBook} from "@/types.ts";
import {getAuthConfig} from "@/services/auth.ts";
import axios from "axios";

const baseUrl = '/api/books'

const getAll = () => {
	return axios
		.get<SavedBook[]>(baseUrl, getAuthConfig())
		.then((res) => res.data)
}

const getPreviousSuggestions = () => {
	return axios
		.get<SavedBook[]>(`${baseUrl}/previousSuggestions`, getAuthConfig())
		.then((res) => res.data)
}

const create = (book: CreateSavedBook) => {
	return axios
		.post<SavedBook>(baseUrl, book, getAuthConfig())
		.then((res) => res.data)
}

const createForPropose = (cycle_id: string, book: CreateSavedBook) => {
	return axios
		.post<SavedBook>(`${baseUrl}/${cycle_id}`, book, getAuthConfig())
		.then((res) => res.data)
}

const update = (bookId: string, book: CreateSavedBook) => {
	return axios
		.put<SavedBook>(`${baseUrl}/${bookId}`, book, getAuthConfig())
		.then((res) => res.data)
}

const removeFromUser = (id: string) => {
	return axios
		.put<SavedBook>(`${baseUrl}/${id}/remove`, {}, getAuthConfig())
		.then((res) => res.data)
}

export default {
	getAll,
	create,
	update,
	removeFromUser,
	createForPropose,
	getPreviousSuggestions
}
