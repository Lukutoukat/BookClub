import { renderHook, act } from '@testing-library/react'
import { AxiosError } from 'axios'
import { describe, it, expect, vi, beforeEach } from 'vitest'

import { useLogin } from '@/hooks/useLogin'
import loginService from '@/services/login'
import { setToken, clearToken } from '@/services/auth'

vi.mock('@/services/login', () => ({
    default: {
        login: vi.fn()
    }
}))

vi.mock('@/services/auth', () => ({
    setToken: vi.fn(),
    clearToken: vi.fn()
}))

describe('useLogin', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        localStorage.clear()
    })

    it('should successfully log in a user', async () => {
        const user = {
            username: 'testuser',
            token: 'test-token'
        }

        vi.mocked(loginService.login).mockResolvedValue(user)

        const { result } = renderHook(() => useLogin())

        let loginResult: boolean | undefined

        await act(async () => {
            loginResult = await result.current.login(
                'testuser',
                'password'
            )
        })

        expect(loginResult).toBe(true)
        expect(loginService.login).toHaveBeenCalledWith({
            username: 'testuser',
            password: 'password'
        })

        expect(localStorage.getItem('loggedBookappUser'))
            .toBe(JSON.stringify(user))

        expect(setToken).toHaveBeenCalledWith('test-token')
        expect(result.current.message).toBeNull()
    })

    it('should display the backend error message when login fails', async () => {
        const error = new AxiosError('request error')

        error.response = {
            data: { error: 'User not found' },
            status: 401,
            statusText: 'Unauthorized',
            headers: {},
            config: {} as never
        }

        vi.mocked(loginService.login).mockRejectedValue(error)

        const { result } = renderHook(() => useLogin())
        let loginResult: boolean | undefined

        await act(async () => {
            loginResult = await result.current.login(
                'wronguser',
                'wrongpassword'
            )
        })

        expect(loginResult).toBe(false)
        expect(result.current.message).toBe('User not found')
    })

    it('should display a default error when AxiosError has no backend error', async () => {
        const error = new AxiosError('request error')

        vi.mocked(loginService.login).mockRejectedValue(error)

        const { result } = renderHook(() => useLogin())

        await act(async () => {
            await result.current.login('testuser', 'wrongpassword')
        })

        expect(result.current.message)
            .toBe('Invalid username or password.')
    })

    it('should display a default error when a non-Axios error occurs', async () => {
        vi.mocked(loginService.login).mockRejectedValue(
            new Error('error')
        )

        const { result } = renderHook(() => useLogin())

        await act(async () => {
        await result.current.login('testuser', 'password')
        })

        expect(result.current.message)
            .toBe('Invalid username or password.')
    })

    it('should successfully log out a user', () => {
        localStorage.setItem(
            'loggedBookappUser',
            JSON.stringify({ username: 'testuser', token: 'test-token' })
        )

        const { result } = renderHook(() => useLogin())

        act(() => result.current.logout())

        expect(localStorage.getItem('loggedBookappUser')).toBeNull()
        expect(clearToken).toHaveBeenCalled()
        expect(result.current.message).toBeNull()
    })
})
