import axios from 'axios'
import { test, expect, vi } from 'vitest'
import type { Mocked } from 'vitest'
import bookclubs from '@/services/bookclubs'

vi.mock('axios')

const mockedAxios = axios as Mocked<typeof axios>

const mockBookClub = {
	name: 'BookClub 1',
	owner_id: 'Owner 1'
}

test('create returns created bookclub', async () => {
	mockedAxios.post.mockResolvedValue({
		data: mockBookClub
	})

	const result = await bookclubs.create(mockBookClub)

	expect(mockedAxios.post).toHaveBeenCalledWith(
		'/api/bookclubs',
		mockBookClub,
		expect.objectContaining({
			headers: expect.objectContaining({
				Authorization: null
			})
		})
	)
	expect(result).toEqual(mockBookClub)
})

test('remove deletes the correct bookclub', async () => {
	const mockId = '1'

	mockedAxios.delete.mockResolvedValue({})

	await bookclubs.remove(mockId)

	expect(mockedAxios.delete).toHaveBeenCalledWith(
		`/api/bookclubs/${mockId}`,
		expect.objectContaining({
			headers: expect.objectContaining({
				Authorization: null
			})
		})
	)
})

test('refreshCode calls correct club', async () => {
	const mockId = "1"

	mockedAxios.post.mockResolvedValue({ newCode: "ABCDE" })

	await bookclubs.refreshCode(mockId)

	expect(mockedAxios.post).toHaveBeenCalledWith(
		`/api/bookclubs/${mockId}/refresh-code`,
		{},
		expect.objectContaining({
			headers: expect.objectContaining({
				Authorization: null
			})
		})
	)
})
