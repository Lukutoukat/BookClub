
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

export function bookHasProposalId(value: SavedBook): value is SavedBook & {proposal_id: string} {
    return (
        typeof (value as ProposedBook).proposal_id === 'string'
    )
}

export function bookHasOwnedByUser(value: SavedBook): value is SavedBook & {owned_by_user: boolean} {
    return (
        typeof (value as ProposedBook).owned_by_user === 'boolean'
    )
}

export function bookHasScore(value: SavedBook): value is SavedBook & { score: number } {
    return (
        typeof (value as ResultBook).score === 'number'
    )
}
