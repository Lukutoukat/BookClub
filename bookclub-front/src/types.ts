
export type Notification = {
	message: string
	type: 'success' | 'error'
}

/* Primary book type */
export interface Book {
    id?: string,
    isbn?: string,
    name?: string,
    author?: string,
    year?: number,
    pages?: number,
    comment?: string,
    language?: string,
    genre?: string,
    extra_data?: {
        helmet_id?: string
    }
}

/* Book saved and returned by backend */
export interface SavedBook extends Book{
    id: string
}

/* Book sent to backend to submit or update a book */
export type CreateSavedBook = Omit<SavedBook, 'id'>

/* Book returned by proposal endpoint */
export interface ProposedBook extends SavedBook {
    proposal_id: string,
    owned_by_user: boolean
}

/* Book returned by results endpoint */
export interface ResultBook extends SavedBook {
    proposal_id: string,
    score: number
}

export function isProposedBook(value: SavedBook): value is ProposedBook {
    return (
        typeof (value as ProposedBook).proposal_id === 'string' &&
        typeof (value as ProposedBook).owned_by_user === 'boolean'
    )
}

export function isResultBook(value: SavedBook): value is ResultBook {
    return (
        typeof (value as ResultBook).proposal_id === 'string' &&
        typeof (value as ResultBook).score === 'number'
    )
}