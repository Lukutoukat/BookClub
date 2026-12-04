import { describe, it, expect, vi, beforeEach } from 'vitest'
import axios from 'axios'
import bookclubService from '@/services/bookclubs'
import { getAuthConfig } from '@/services/auth'

vi.mock('axios', () => ({
    default: {
        post: vi.fn(),
        get: vi.fn(),
        patch: vi.fn(),
        delete: vi.fn()
    }
}))

vi.mock('@/services/auth', () => ({
    getAuthConfig: vi.fn(() => ({ headers: { Authorization: 'Bearer test' } }))
}))

describe('bookclubs service', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    const mockClub = {
        id: 'club-1',
        name: 'Readers',
        proposalLimit: 5
    }

    it('creates a bookclub', async () => {
        vi.mocked(axios.post).mockResolvedValue({ data: mockClub })

        const result = await bookclubService.create({ name: 'Readers' })

        expect(axios.post).toHaveBeenCalledWith(
            '/api/bookclubs',
            { name: 'Readers' },
            getAuthConfig()
        )
        expect(result).toEqual(mockClub)
    })

    it('gets all bookclubs', async () => {
        vi.mocked(axios.get).mockResolvedValue({ data: [mockClub] })

        const result = await bookclubService.getAll()

        expect(axios.get).toHaveBeenCalledWith(
            '/api/bookclubs',
            getAuthConfig()
        )
        expect(result).toEqual([mockClub])
    })

    it('gets a bookclub by ID', async () => {
        vi.mocked(axios.get).mockResolvedValue({ data: mockClub })

        const result = await bookclubService.get('club-1')

        expect(axios.get).toHaveBeenCalledWith(
            '/api/bookclubs/club-1',
            getAuthConfig()
        )
        expect(result).toEqual(mockClub)
    })

    it('updates a bookclub proposal limit', async () => {
        vi.mocked(axios.patch).mockResolvedValue({ data: mockClub })

        const result = await bookclubService.updateProposalLimit('club-1', 5)

        expect(axios.patch).toHaveBeenCalledWith(
            '/api/bookclubs/club-1/proposal-limit',
            { proposalLimit: 5 },
            getAuthConfig()
        )
        expect(result).toEqual(mockClub)
    })

    it('removes a bookclub', async () => {
        const response = { status: 204 }
        vi.mocked(axios.delete).mockResolvedValue(response)

        const result = await bookclubService.remove('club-1')

        expect(axios.delete).toHaveBeenCalledWith(
            '/api/bookclubs/club-1',
            getAuthConfig()
        )
        expect(result).toEqual(response)
    })

    it('updates a bookclub proposal limit to null', async () => {
        const updatedClub = { ...mockClub, proposalLimit: null }

        vi.mocked(axios.patch).mockResolvedValue({ data: updatedClub })

        const result = await bookclubService.updateProposalLimit('club-1', null)

        expect(axios.patch).toHaveBeenCalledWith(
            '/api/bookclubs/club-1/proposal-limit',
            { proposalLimit: null },
            getAuthConfig()
        )
        expect(result).toEqual(updatedClub)
    })
})

