import type {Book} from "@/types.ts";
import {useEffect, useState} from "react";

const finnaCoverUrl = 'https://api.finna.fi/Cover/Show?recordid='

const hasRealCover = (url: string) =>
    new Promise<boolean>((resolve) => {
        const img = new Image();
        // missing covers are a 10x10 transparent gif
        img.onload = () => resolve(!(img.naturalWidth === 10 && img.naturalHeight === 10));
        img.onerror = () => resolve(false);
        img.src = url;
    });

async function resolveBookCoverUrl(helmetId: string): Promise<string | undefined> {
    const coverUrl = finnaCoverUrl + encodeURIComponent(helmetId);
    const hasCover = await hasRealCover(coverUrl)
    return hasCover ? coverUrl : undefined
}

export const useBookCover = (book: Book) => {
    const [loading, setLoading] = useState<boolean>(true)
    const [coverUrl, setCoverUrl] = useState<string | undefined>(undefined)

    useEffect(() => {
        async function resolveCover(helmetId: string) {
            try {
                const coverUrl = await resolveBookCoverUrl(helmetId)
                if (coverUrl) setCoverUrl(coverUrl)
            } catch {} finally {
                setLoading(false)
            }
        }

        const helmetId = book.extra_data?.helmet_id
        if (helmetId) {
            setLoading(true)
            void resolveCover(helmetId)
        }
    }, [book])

    return {loading, coverUrl}
}