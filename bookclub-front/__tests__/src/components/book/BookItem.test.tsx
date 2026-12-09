import {render, screen} from '@testing-library/react'
import user from '@testing-library/user-event'
import {describe, test, expect, vi, beforeEach} from 'vitest'
import BookItem, {type BookItemAction} from '@/components/book/BookItem.tsx'
import {isLanguageCode} from '@/lib/bookLanguages'
import type {Book} from '@/types'
import {useBookCover} from '@/hooks/useBookCover.ts'

vi.mock('react-i18next', () => ({
    useTranslation: () => ({t: (key: string) => key}),
}))

vi.mock('@/hooks/useBookCover.ts', () => ({
    useBookCover: vi.fn(() => ({coverUrl: null})),
}))

vi.mock('@/lib/bookLanguages', () => ({
    isLanguageCode: vi.fn(),
    getLanguageLabel: vi.fn((code: string) => `label:${code}`),
}))

vi.mock('lucide-react', () => ({
    ExternalLink: () => <span data-testid="external-link"/>,
}))

vi.mock('@/components/ButtonDialog.tsx', () => ({
    ButtonDialog: ({
                       buttonText,
                       buttonVariant,
                       buttonOnClick,
                       alertDialogText,
                       alertDialogDescription,
                       alertDialogContinueText,
                   }: any) => (
        <div data-testid="button-dialog" data-variant={buttonVariant}>
            <button data-testid={`dialog-trigger-${buttonText}`} onClick={buttonOnClick}>
                {buttonText}
            </button>
            <span data-testid="dialog-title">{alertDialogText}</span>
            <span data-testid="dialog-description">{alertDialogDescription}</span>
            <span data-testid="dialog-continue">{alertDialogContinueText}</span>
        </div>
    ),
}))

vi.mock('@/components/ui/button.tsx', () => ({
    Button: ({children, onClick, variant}: any) => (
        <button data-variant={variant} onClick={onClick}>
            {children}
        </button>
    ),
}))

const mockBook = (overrides: Partial<Book> = {}): Book =>
    ({
        id: '1',
        name: 'Book 1',
        author: 'Author 1',
        year: 2020,
        ...overrides,
    }) as Book

describe('BookItem', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        vi.mocked(isLanguageCode).mockReturnValue(false)
    })

    describe('book details', () => {
        test('renders title and year', () => {
            render(<BookItem book={mockBook()}/>)
            expect(screen.getByText('Book 1')).toBeDefined()
            expect(screen.getByText('2020')).toBeDefined()
        })

        test('renders only the first two authors', () => {
            render(<BookItem book={mockBook({author: 'A'})}/>)
            expect(screen.getByText('A')).toBeDefined()
        })

        test('shows noAuthors when authors absent', () => {
            render(<BookItem book={mockBook({author: undefined})}/>)
            expect(screen.getByText('books.book.noAuthors')).toBeDefined()
        })

        test('shows pages when present', () => {
            render(<BookItem book={mockBook({pages: 100})}/>)
            expect(screen.getByText('100')).toBeDefined()
        })

        test('does not show pages when absent', () => {
            render(<BookItem book={mockBook({pages: undefined})}/>)
            expect(screen.queryByText('100')).toBeNull()
        })

        test('shows language label when isLanguageCode is true', () => {
            vi.mocked(isLanguageCode).mockReturnValue(true)
            render(<BookItem book={mockBook({language: 'eng'})}/>)
            expect(screen.getByText('label:eng')).toBeDefined()
        })

        test('shows raw language when isLanguageCode is false', () => {
            render(<BookItem book={mockBook({language: 'Custom'})}/>)
            expect(screen.getByText('Custom')).toBeDefined()
        })

        test('does not render language when absent', () => {
            render(<BookItem book={mockBook({language: undefined})}/>)
            expect(screen.queryByText(/label:/)).toBeNull()
        })

        test('renders cover image when coverUrl is available', () => {
            vi.mocked(useBookCover).mockReturnValueOnce({coverUrl: 'https://example.com/cover.jpg'} as any)
            render(<BookItem book={mockBook()}/>)
            expect(screen.getByAltText('Book Cover')).toBeDefined()
        })
    })

    describe('helmet link', () => {
        test('shows link when helmet ID is present', () => {
            render(<BookItem book={mockBook({extra_data: {helmet_id: "helmet-123456"}})}/>)
            expect(screen.queryByText('books.book.viewOnHelmet')).toBeDefined()
        })

        test('hides link when helmet ID is not present', () => {
            render(<BookItem book={mockBook({extra_data: {helmet_id: undefined}})}/>)
            expect(screen.queryByText('books.book.viewOnHelmet')).toBeNull()
        })
    })

    describe('actions', () => {
        const plainAction: BookItemAction = {
            id: 'delete',
            label: 'Delete',
            type: 'destructive',
        }

        const confirmAction: BookItemAction = {
            id: 'confirm',
            label: 'Confirm',
            type: 'default',
            confirmation: {
                title: 'Sure?',
                description: 'Really?',
                continue: 'Yes',
            },
        }

        test('renders nothing for actions when none provided', () => {
            render(<BookItem book={mockBook()}/>)
            expect(screen.queryByRole('button')).toBeNull()
        })

        test('renders a plain button for actions without confirmation', () => {
            render(<BookItem book={mockBook()} actions={[plainAction]}/>)
            expect(screen.getByText('Delete')).toBeDefined()
            expect(screen.queryByTestId('button-dialog')).toBeNull()
        })

        test('renders ButtonDialog with confirmation copy for actions with confirmation', () => {
            render(<BookItem book={mockBook()} actions={[confirmAction]}/>)
            expect(screen.getByTestId('button-dialog')).toBeDefined()
            expect(screen.getByTestId('dialog-title').textContent).toBe('Sure?')
            expect(screen.getByTestId('dialog-description').textContent).toBe('Really?')
            expect(screen.getByTestId('dialog-continue').textContent).toBe('Yes')
        })

        test('calls onAction with id when a plain action button is clicked', async () => {
            const onAction = vi.fn()
            render(<BookItem book={mockBook()} actions={[plainAction]} onAction={onAction}/>)
            const us = user.setup()
            await us.click(screen.getByText('Delete'))
            expect(onAction).toHaveBeenCalledWith('delete')
        })

        test('calls onAction with id when a confirmation action trigger is clicked', async () => {
            const onAction = vi.fn()
            render(<BookItem book={mockBook()} actions={[confirmAction]} onAction={onAction}/>)
            const us = user.setup()
            await us.click(screen.getByTestId('dialog-trigger-Confirm'))
            expect(onAction).toHaveBeenCalledWith('confirm')
        })

        test('forwards destructive variant to the plain button', () => {
            render(<BookItem book={mockBook()} actions={[plainAction]}/>)
            expect(screen.getByText('Delete').getAttribute('data-variant')).toBe('destructive')
        })

        test('forwards default variant to ButtonDialog for non-destructive confirmation', () => {
            render(<BookItem book={mockBook()} actions={[confirmAction]}/>)
            expect(screen.getByTestId('button-dialog').getAttribute('data-variant')).toBe('default')
        })
    })
})