import {describe, test, expect, vi, beforeEach} from 'vitest'
import {renderHook, waitFor} from '@testing-library/react'
import {useBookCover} from '@/hooks/useBookCover'
import type {Book} from '@/types.ts'

let imageWidth = 100
let imageHeight = 100
let imageFails = false

beforeEach(() => {
    imageWidth = 100
    imageHeight = 100
    imageFails = false
    vi.stubGlobal('Image', function () {
        return {
            naturalWidth: imageWidth,
            naturalHeight: imageHeight,
            onload: null as (() => void) | null,
            onerror: null as (() => void) | null,
            set src(_: string) {
                if (imageFails) this.onerror?.()
                else this.onload?.()
            },
        }
    })
})

const makeBook = (helmetId?: string): Book =>
    ({
        extra_data: helmetId !== undefined ? {helmet_id: helmetId} : undefined,
    }) as unknown as Book

const finnaCoverUrl = (id: string) =>
    'https://api.finna.fi/Cover/Show?recordid=' + encodeURIComponent(id)

describe('useBookCover', () => {
    test('starts with loading=true and no coverUrl', () => {
        const {result} = renderHook(() => useBookCover(makeBook()))
        expect(result.current.loading).toBe(true)
        expect(result.current.coverUrl).toBeUndefined()
    })

    test('does not resolve a cover when helmet_id is missing', async () => {
        const {result} = renderHook(() => useBookCover(makeBook()))
        await waitFor(() => expect(result.current.loading).toBe(true))
        expect(result.current.coverUrl).toBeUndefined()
    })

    test('does not resolve a cover when helmet_id is an empty string', async () => {
        const {result} = renderHook(() => useBookCover(makeBook('')))
        await waitFor(() => expect(result.current.loading).toBe(true))
        expect(result.current.coverUrl).toBeUndefined()
    })

    test('resolves a cover URL when a real cover exists', async () => {
        const {result} = renderHook(() => useBookCover(makeBook('book1')))
        await waitFor(() => expect(result.current.coverUrl).toBe(finnaCoverUrl('book1')))
    })

    test('URL-encodes the helmet_id in the cover URL', async () => {
        const {result} = renderHook(() => useBookCover(makeBook('a/b c')))
        await waitFor(() => expect(result.current.coverUrl).toBe(finnaCoverUrl('a/b c')))
    })

    test('leaves coverUrl undefined for a 10x10 placeholder cover', async () => {
        imageWidth = 10
        imageHeight = 10
        const {result} = renderHook(() => useBookCover(makeBook('book1')))
        await waitFor(() => expect(result.current.loading).toBe(false))
        expect(result.current.coverUrl).toBeUndefined()
    })

    test('leaves coverUrl undefined when the image fails to load', async () => {
        imageFails = true
        const {result} = renderHook(() => useBookCover(makeBook('book1')))
        await waitFor(() => expect(result.current.loading).toBe(false))
        expect(result.current.coverUrl).toBeUndefined()
    })
})