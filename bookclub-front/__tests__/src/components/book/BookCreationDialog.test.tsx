import React from 'react'
import {act, render, screen, waitFor} from '@testing-library/react'
import user from '@testing-library/user-event'
import {describe, test, expect, vi, beforeEach} from 'vitest'
import BookCreationDialog from '@/components/book/BookCreationDialog.tsx'

const selectionOutcome = vi.hoisted(() => vi.fn())

vi.mock('react-i18next', () => ({
    useTranslation: () => ({t: (key: string) => key}),
}))

vi.mock('@/services/books.ts', () => ({
    toGeneric: (b: any) => b,
}))

const DialogCtx = React.createContext<{ open: boolean; setOpen: (v: boolean) => void }>({
    open: false,
    setOpen: () => {
    },
})

vi.mock('@/components/ui/dialog.tsx', () => ({
    Dialog: ({open, onOpenChange, children}: any) => (
        <DialogCtx.Provider value={{open, setOpen: onOpenChange}}>{children}</DialogCtx.Provider>
    ),
    DialogTrigger: ({children}: any) => {
        const {setOpen} = React.useContext(DialogCtx)
        return React.cloneElement(children, {onClick: () => setOpen(true)})
    },
    DialogContent: ({children}: any) => {
        const {open, setOpen} = React.useContext(DialogCtx)
        return open ? <div data-testid="dialog-content" onKeyDown={(event) => {
            if (event.key === 'Escape') setOpen(false)
        }}>{children}</div> : null
    },
    DialogHeader: ({children}: any) => <div>{children}</div>,
    DialogTitle: ({children}: any) => <div>{children}</div>,
    DialogFooter: ({children}: any) => <div>{children}</div>,
    DialogClose: ({children}: any) => {
        const {setOpen} = React.useContext(DialogCtx)
        return React.cloneElement(children, {onClick: () => setOpen(false)})
    },
}))

vi.mock('@/components/ui/toggle-group.tsx', () => ({
    ToggleGroup: ({onValueChange, children}: any) => (
        <div data-testid="toggle-group">
            {React.Children.map(children, (child: any) =>
                React.cloneElement(child, {onClick: () => onValueChange(child.props.value)})
            )}
        </div>
    ),
    ToggleGroupItem: ({children, onClick}: any) => (
        <button data-testid={`tab-${children}`} onClick={onClick}>
            {children}
        </button>
    ),
}))

vi.mock('@/components/book/HelmetBookSearch', () => ({
    default: ({onSelectBook}: any) => (
        <button data-testid="helmet-search" onClick={() => {
            void onSelectBook({id: 'h1', name: 'Helmet Book'}).then(selectionOutcome)
        }}>
            pick-helmet-book
        </button>
    ),
}))

vi.mock('@/components/BookForm', () => ({
    default: ({onBookAdded}: any) => {
        const [name, setName] = React.useState('Manual Book')
        return (
            <div>
                <input aria-label="Book name" value={name} onChange={(event) => setName(event.target.value)} />
                <button data-testid="manual-form" onClick={() => onBookAdded({name, author: 'A'})}>
                    submit-manual
                </button>
            </div>
        )
    },
}))

describe('BookCreationDialog', () => {
    beforeEach(() => vi.clearAllMocks())

    const setup = (onSelectBook = vi.fn()) => {
        render(
            <BookCreationDialog
                DialogButton={<button data-testid="open-dialog">Open</button>}
                onSelectBook={onSelectBook}
            />
        )
        return {onSelectBook, us: user.setup()}
    }

    test('renders the trigger button', () => {
        setup()
        expect(screen.getByTestId('open-dialog')).toBeDefined()
    })

    test('opens the dialog when trigger is clicked', async () => {
        const {us} = setup()
        await us.click(screen.getByTestId('open-dialog'))
        expect(screen.getByText('books.dialog.title')).toBeDefined()
    })

    test('defaults to helmet tab and shows HelmetBookSearch', async () => {
        const {us} = setup()
        await us.click(screen.getByTestId('open-dialog'))
        expect(screen.getByTestId('helmet-search')).toBeDefined()
        expect(screen.queryByTestId('manual-form')).toBeNull()
    })

    test('switches to manual tab and shows BookForm', async () => {
        const {us} = setup()
        await us.click(screen.getByTestId('open-dialog'))
        await us.click(screen.getByTestId('tab-books.dialog.manual.tab'))
        expect(screen.getByTestId('manual-form')).toBeDefined()
        expect(screen.queryByTestId('helmet-search')).toBeNull()
    })

    test('selecting a helmet book invokes onSelectBook and closes the dialog', async () => {
        const {onSelectBook, us} = setup()
        await us.click(screen.getByTestId('open-dialog'))
        await us.click(screen.getByTestId('helmet-search'))

        expect(onSelectBook).toHaveBeenCalledWith({id: 'h1', name: 'Helmet Book'})
        expect(selectionOutcome).toHaveBeenCalledWith(true)
        expect(screen.queryByTestId('dialog-content')).toBeNull()
    })

    test('reports failed helmet saves and allows a successful retry', async () => {
        const onSelectBook = vi.fn()
            .mockRejectedValueOnce(new Error('Save failed'))
            .mockResolvedValueOnce(undefined)
        const {us} = setup(onSelectBook)
        await us.click(screen.getByTestId('open-dialog'))
        await us.click(screen.getByTestId('helmet-search'))

        await waitFor(() => expect(selectionOutcome).toHaveBeenCalledWith(false))
        expect(screen.getByTestId('dialog-content')).toBeDefined()
        await us.click(screen.getByTestId('helmet-search'))
        await waitFor(() => expect(selectionOutcome).toHaveBeenLastCalledWith(true))
        expect(onSelectBook).toHaveBeenCalledTimes(2)
        expect(screen.queryByTestId('dialog-content')).toBeNull()
    })

    test('reports a duplicate helmet selection as unsuccessful while saving', async () => {
        let resolveSave!: () => void
        const onSelectBook = vi.fn(() => new Promise<void>((resolve) => { resolveSave = resolve }))
        const {us} = setup(onSelectBook)
        await us.click(screen.getByTestId('open-dialog'))
        await us.click(screen.getByTestId('helmet-search'))
        await us.click(screen.getByTestId('helmet-search'))

        expect(onSelectBook).toHaveBeenCalledOnce()
        expect(selectionOutcome).toHaveBeenCalledWith(false)
        expect(screen.getByTestId('dialog-content')).toBeDefined()
        await act(async () => resolveSave())
        expect(selectionOutcome).toHaveBeenLastCalledWith(true)
    })

    test('submitting the manual form invokes onSelectBook and closes', async () => {
        const {onSelectBook, us} = setup()
        await us.click(screen.getByTestId('open-dialog'))
        await us.click(screen.getByTestId('tab-books.dialog.manual.tab'))
        await us.click(screen.getByTestId('manual-form'))

        expect(onSelectBook).toHaveBeenCalledWith(
            expect.objectContaining({
                name: 'Manual Book',
                author: 'A'
            })
        )
        expect(screen.queryByTestId('dialog-content')).toBeNull()
    })

    test('keeps the draft while saving, prevents duplicate saves, and closes on success', async () => {
        let resolveSave!: () => void
        const onSelectBook = vi.fn(() => new Promise<void>((resolve) => { resolveSave = resolve }))
        const {us} = setup(onSelectBook)
        await us.click(screen.getByTestId('open-dialog'))
        await us.click(screen.getByTestId('tab-books.dialog.manual.tab'))
        await us.clear(screen.getByLabelText('Book name'))
        await us.type(screen.getByLabelText('Book name'), 'My draft')
        await us.click(screen.getByTestId('manual-form'))
        await us.click(screen.getByTestId('manual-form'))
        await us.click(screen.getByText('Cancel'))
        await us.keyboard('{Escape}')
        await us.click(screen.getByTestId('open-dialog'))

        expect(onSelectBook).toHaveBeenCalledOnce()
        expect(screen.getByLabelText('Book name')).toHaveValue('My draft')
        await act(async () => resolveSave())
        expect(screen.queryByTestId('dialog-content')).toBeNull()
    })

    test('allows dismissal after a save fails', async () => {
        let rejectSave!: (error: Error) => void
        const onSelectBook = vi.fn(() => new Promise<void>((_, reject) => { rejectSave = reject }))
        const {us} = setup(onSelectBook)
        await us.click(screen.getByTestId('open-dialog'))
        await us.click(screen.getByTestId('helmet-search'))
        await us.click(screen.getByText('Cancel'))
        expect(screen.getByTestId('dialog-content')).toBeDefined()

        await act(async () => rejectSave(new Error('Save failed')))
        await us.click(screen.getByText('Cancel'))
        expect(screen.queryByTestId('dialog-content')).toBeNull()
    })

    test('keeps the draft on failure and allows a successful retry', async () => {
        const onSelectBook = vi.fn()
            .mockRejectedValueOnce(new Error('Save failed'))
            .mockResolvedValueOnce(undefined)
        const {us} = setup(onSelectBook)
        await us.click(screen.getByTestId('open-dialog'))
        await us.click(screen.getByTestId('tab-books.dialog.manual.tab'))
        await us.clear(screen.getByLabelText('Book name'))
        await us.type(screen.getByLabelText('Book name'), 'My draft')
        await us.click(screen.getByTestId('manual-form'))

        expect(screen.getByLabelText('Book name')).toHaveValue('My draft')
        await us.click(screen.getByTestId('manual-form'))
        await waitFor(() => expect(screen.queryByTestId('dialog-content')).toBeNull())
        expect(onSelectBook).toHaveBeenCalledTimes(2)
        expect(onSelectBook).toHaveBeenLastCalledWith({name: 'My draft', author: 'A'})
    })

    test('cancel closes the dialog', async () => {
        const {us} = setup()
        await us.click(screen.getByTestId('open-dialog'))
        expect(screen.getByTestId('dialog-content')).toBeDefined()

        await us.click(screen.getByText('Cancel'))
        expect(screen.queryByTestId('dialog-content')).toBeNull()
    })
})