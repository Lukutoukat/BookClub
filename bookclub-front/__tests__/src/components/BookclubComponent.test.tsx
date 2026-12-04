import {describe, it, expect, vi, beforeEach} from 'vitest'
import {render, screen, waitFor, fireEvent} from '@testing-library/react'
import {BookclubComponent} from '@/components/BookclubComponent'
import bookclubService from '@/services/bookclubs'

vi.mock('@/services/bookclubs', () => ({
    default: {
        get: vi.fn(),
        refreshCode: vi.fn()
    }
}))

const {mockShowSuccess, mockShowError, mockWriteText} = vi.hoisted(() => ({
    mockShowSuccess: vi.fn(),
    mockShowError: vi.fn(),
    mockWriteText: vi.fn()
}))

vi.mock('@/context/NotificationContext.tsx', () => ({
    useNotification: () => ({
        showSuccess: mockShowSuccess,
        showError: mockShowError
    })
}))

vi.mock('react-i18next', () => ({
    useTranslation: () => ({t: (key: string) => key})
}))

vi.mock('@/components/PageHeader', () => ({
    PageHeader: ({title, description, badgeText, children}: any) => (
        <div>
            <span>{badgeText}</span>
            <h1>{title}</h1>
            <p>{description}</p>
            {children}
        </div>
    )
}))

vi.mock('@/components/ButtonDialog.tsx', () => ({
    ButtonDialog: ({buttonOnClick}: any) => (
        <button data-testid="refresh-button" onClick={buttonOnClick}>
            refresh
        </button>
    )
}))

const mockedGet = vi.mocked(bookclubService.get)
const mockedRefresh = vi.mocked(bookclubService.refreshCode)

const mockBookclub = {
    id: '1',
    name: 'Test Club',
    owner_id: '1',
    invite_code: 'CODE123'
}

describe('BookclubComponent', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        mockWriteText.mockResolvedValue(undefined)
        Object.defineProperty(navigator, 'clipboard', {
            value: {writeText: mockWriteText},
            configurable: true
        })
    })

    it('renders nothing while loading', () => {
        mockedGet.mockReturnValue(new Promise(() => {
        }) as any)
        const {container} = render(<BookclubComponent bookclubId="1"/>)
        expect(container).toBeEmptyDOMElement()
    })

    it('renders book club name and invite code', async () => {
        mockedGet.mockResolvedValue(mockBookclub)
        render(<BookclubComponent bookclubId="1"/>)

        await waitFor(() => {
            expect(screen.getByText('Test Club')).toBeInTheDocument()
            expect(screen.getByText('CODE123')).toBeInTheDocument()
        })
    })

    it('shows not found message when book club is missing', async () => {
        mockedGet.mockResolvedValue(undefined)
        render(<BookclubComponent bookclubId="1"/>)

        await waitFor(() => {
            expect(screen.getByText('club.notFound')).toBeInTheDocument()
        })
    })

    it('does not render invite controls when invite code is missing', async () => {
        mockedGet.mockResolvedValue({id: '1', name: 'Test Club'} as any)
        render(<BookclubComponent bookclubId="1"/>)

        await waitFor(() => {
            expect(screen.getByText('Test Club')).toBeInTheDocument()
        })
        expect(screen.queryByTestId('refresh-button')).not.toBeInTheDocument()
    })

    it('copies invite code when copy button is clicked', async () => {
        mockedGet.mockResolvedValue(mockBookclub)
        render(<BookclubComponent bookclubId="1"/>)

        const copyButton = await screen.findByRole('button', {name: /CODE123/})
        fireEvent.click(copyButton)

        await waitFor(() => {
            expect(mockWriteText).toHaveBeenCalledWith('CODE123')
            expect(mockShowSuccess).toHaveBeenCalledWith('club.invite.copied')
        })
    })

    it('does not show success when clipboard write fails', async () => {
        mockWriteText.mockRejectedValueOnce(new Error('fail'))
        mockedGet.mockResolvedValue(mockBookclub)
        render(<BookclubComponent bookclubId="1"/>)

        const copyButton = await screen.findByRole('button', {name: /CODE123/})
        fireEvent.click(copyButton)

        await waitFor(() => {
            expect(mockWriteText).toHaveBeenCalled()
        })
        expect(mockShowSuccess).not.toHaveBeenCalled()
    })

	it('refreshes invite code, refetches, and shows the new code', async () => {
		mockedGet
			.mockResolvedValueOnce(mockBookclub)
			.mockResolvedValueOnce({...mockBookclub, invite_code: 'NEWCODE'})
		mockedRefresh.mockResolvedValue({newCode: 'NEWCODE'})

		render(<BookclubComponent bookclubId="1"/>)

		const refreshButton = await screen.findByTestId('refresh-button')
		fireEvent.click(refreshButton)

		await waitFor(() => {
			expect(mockedRefresh).toHaveBeenCalledWith('1')
			expect(mockedGet).toHaveBeenCalledTimes(2)
			expect(mockShowSuccess).toHaveBeenCalledWith('club.invite.refreshed')
		})

		expect(await screen.findByText('NEWCODE')).toBeInTheDocument()
		expect(screen.queryByText('CODE123')).not.toBeInTheDocument()
	})

	it('shows error when refresh fails', async () => {
		mockedGet.mockResolvedValue(mockBookclub)
		mockedRefresh.mockRejectedValue(new Error('fail'))

		render(<BookclubComponent bookclubId="1"/>)

		const refreshButton = await screen.findByTestId('refresh-button')
		fireEvent.click(refreshButton)

		await waitFor(() => {
			expect(mockShowError).toHaveBeenCalledWith('club.invite.refreshFailed')
		})

		expect(mockedGet).toHaveBeenCalledTimes(1)
		expect(mockShowSuccess).not.toHaveBeenCalled()
	})

})