import React, {useRef, useState} from "react";
import {Button} from "@/components/ui/button.tsx";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger
} from "@/components/ui/dialog.tsx";
import BookForm from "@/components/BookForm.tsx";
import HelmetBookSearch from "@/components/book/HelmetBookSearch.tsx";
import {ToggleGroup, ToggleGroupItem} from "@/components/ui/toggle-group.tsx";
import {useTranslation} from "react-i18next";
import type {Book, CreateSavedBook} from "@/types.ts";

interface BookCreationDialogProps {
    DialogButton: React.ReactElement,
    onSelectBook: (book: Book) => Promise<void> | void,
}

const BookCreationDialog = ({DialogButton, onSelectBook}: BookCreationDialogProps) => {
    const {t} = useTranslation('pages')

    const [tab, setTab] = useState<string>("helmet");
    const [open, setOpen] = useState<boolean>(false)
    const saving = useRef(false)

    const selectBook = async (book: CreateSavedBook) => {
        if (saving.current) return
        saving.current = true
        try {
            await onSelectBook(book)
            setOpen(false)
        } catch {
            return
        } finally {
            saving.current = false
        }
    }

    return (
        <Dialog open={open} onOpenChange={(nextOpen) => {
            if (!saving.current) setOpen(nextOpen)
        }} defaultOpen={true}>
            <DialogTrigger asChild>
                {DialogButton}
            </DialogTrigger>
            <DialogContent
                className="min-w-[80%] rounded-xl sm:rounded-4xl p-6 max-h-[90dvh] overflow-y-scroll">
                <div className="min-w-0">

                    <DialogHeader>
                        <DialogTitle className="font-heading text-xl sm:text-4xl">{t('books.dialog.title')}</DialogTitle>
                    </DialogHeader>

                    <div className="flex flex-col gap-3 pt-2 w-full min-w-0">

                        <ToggleGroup type="single" value={tab} onValueChange={(value) => value && setTab(value)}>
                            <ToggleGroupItem value="helmet" className="bg-secondary hover:bg-accent/90 dark:bg-accent dark:hover:bg-accent/70 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground dark:data-[state=on]:bg-primary dark:data-[state=on]:text-primary-foreground">{t('books.dialog.helmet.tab')}</ToggleGroupItem>
                            <ToggleGroupItem value="manual" className="bg-secondary hover:bg-accent/90 dark:bg-accent dark:hover:bg-accent/70 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground dark:data-[state=on]:bg-primary dark:data-[state=on]:text-primary-foreground">{t('books.dialog.manual.tab')}</ToggleGroupItem>
                        </ToggleGroup>

                        {tab === "helmet" ? (
                            <>
                                <HelmetBookSearch onSelectBook={(book) => {
                                    void selectBook(book)
                                }}/>
                            </>
                        ) : (
                            <>
                                <BookForm helmetSearch={false} headless={true} cycle_id="" onBookAdded={(book) => {
                                    if (book) {
                                        void selectBook(book)
                                    }
                                }} />
                            </>
                        )}
                    </div>


                </div>

                <DialogFooter>
                    <DialogClose asChild>
                        <Button variant="outline">Cancel</Button>
                    </DialogClose>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}

export default BookCreationDialog