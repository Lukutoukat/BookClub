import {type BookProvider, BookProviderError, type FetchedProviderBook} from "@/services/book-providers/index.ts";
import axios from "axios";

const finnaSearchUrl = 'https://api.finna.fi/v1/search'

export interface FinnaAuthors {
    primary?: Record<string, unknown>
}

interface FinnaBook {
    id: string
    title?: string
    year?: string
    languages?: string[]
    authors?: FinnaAuthors
    physicalDescriptions?: string[]
    genres?: string[]
    images?: string[]
}

interface FinnaSearchResponse {
    resultCount: number
    records?: FinnaBook[]
}

const searchHelmetBooks = async (query: string, languages: string[], page: number, limit: number) => {
    const params = new URLSearchParams()
    params.append("lookfor", query)
    params.append("sort", "relevance")
    params.append("filter[]", 'format:"0/Book/"')
    params.append("filter[]", '-format:"1/Book/AudioBook/"')
    params.append("filter[]", 'building:"0/Helmet/"')
    languages.forEach((language) => {
        params.append("filter[]", `~language:"${language}"`)
    })
    params.append("limit", limit.toString())
    params.append("page", page.toString())
    params.append("field[]", "id")
    params.append("field[]", "title")
    params.append("field[]", "year")
    params.append("field[]", "languages")
    params.append("field[]", "authors")
    params.append("field[]", "images")
    params.append("field[]", "physicalDescriptions")
    params.append("field[]", "genres")

    const response = await axios.get<FinnaSearchResponse>(finnaSearchUrl, {params});
    return response.data.records ?? [];
}

function extractPageCount(book: FinnaBook): number | undefined {
    const physicalDescription = book.physicalDescriptions?.[0]
    if (!physicalDescription) {
        return undefined
    }

    let segment: string | undefined
    if (physicalDescription.includes(":")) {
        segment = physicalDescription.split(":")[0]
    } else if (physicalDescription.includes(";")) {
        segment = physicalDescription.split(";")[0]
    }
    if (!segment) {
        return undefined
    }

    const match = segment.match(/\d+/)
    return match ? parseInt(match[0], 10) : undefined
}

export interface FinnaBookRecord extends FetchedProviderBook {
    provider: 'finna'
}

export function isFinnaBookRecord(record: unknown): record is FinnaBookRecord {
    return (
        typeof record === 'object' &&
        record !== null &&
        'provider' in record &&
        record.provider === 'finna' &&
        'helmetId' in record &&
        typeof record.helmetId === 'string'
    )
}

export const FinnaProvider: BookProvider<FinnaBookRecord> = {
    fetch: async (opts) => {
        try {
            const books = await searchHelmetBooks(opts.title ?? "", opts.languages ?? [], opts.page ?? 0, opts.limit ?? 10);
            const bookRecords = books.map((book): FinnaBookRecord => {
                const author = book.authors?.primary
                    ? Object.keys(book.authors.primary)[0]
                    : undefined
                const genre = book.genres?.[0]
                const extractedPages = extractPageCount(book) ?? undefined

                return {
                    provider: 'finna',
                    id: book.id,
                    author: author,
                    genre: genre,
                    language: book.languages?.[0],
                    name: book.title ?? "",
                    pages: extractedPages,
                    year: book.year ? Number(book.year) : undefined,
                    extra_data: {
                        helmet_id: book.id
                    }
                };
            })

            return {result: bookRecords}
        } catch (error) {
            const message = error instanceof Error ? error.message : "Failed to fetch Finna API"
            return {result: [], error: new BookProviderError("OTHER", message)}
        }
    }
} as const