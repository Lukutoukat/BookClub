import React from 'react'
import {render, screen} from '@testing-library/react'
import user from '@testing-library/user-event'
import {describe, test, expect, vi, beforeEach} from 'vitest'
import BookEditDialog from '@/components/book/BookEditDialog.tsx'

vi.mock('react-i18next', () => ({
    useTranslation: () => ({t: (key: string) => key}),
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
    DialogContent: ({children}: any) => {
        const {open} = React.useContext(DialogCtx)
        return open ? <div data-testid="dialog-content">{children}</div> : null
    },
    DialogHeader: ({children}: any) => <div>{children}</div>,
    DialogTitle: ({children}: any) => <div>{children}</div>,
}))

vi.mock('@/components/BookForm.tsx', () => ({
    default: ({onBookAdded}: any) => (
        <button data-testid="book-form" onClick={() => onBookAdded({name: 'Edited Book', author: 'A'})}>
            submit-form
        </button>
    ),
}))

describe('BookEditDialog', () => {
    beforeEach(() => vi.clearAllMocks())

    const bookToEdit = {id: 'b1', name: 'Original Book', author: 'A'}

    const setup = (props: Partial<React.ComponentProps<typeof BookEditDialog>> = {}) => {
        const onEdit = vi.fn()
        const onOpenChange = vi.fn()
        render(
            <BookEditDialog
                bookToEdit={bookToEdit}
                open={true}
                onOpenChange={onOpenChange}
                onEdit={onEdit}
                {...props}
            />
        )
        return {onEdit, onOpenChange, us: user.setup()}
    }

    test('renders title and form when open with a book to edit', () => {
        setup()
        expect(screen.getByText('books.form.editTitle')).toBeDefined()
        expect(screen.getByTestId('book-form')).toBeDefined()
    })

    test('does not render the form when no book is provided', () => {
        setup({bookToEdit: undefined})
        expect(screen.getByTestId('dialog-content')).toBeDefined()
        expect(screen.queryByTestId('book-form')).toBeNull()
    })

    test('does not render content when closed', () => {
        setup({open: false})
        expect(screen.queryByTestId('dialog-content')).toBeNull()
    })

    test('submitting the form calls onEdit with the book data', async () => {
        const {onEdit, us} = setup()
        await us.click(screen.getByTestId('book-form'))
        expect(onEdit).toHaveBeenCalledWith({name: 'Edited Book', author: 'A'})
    })
})