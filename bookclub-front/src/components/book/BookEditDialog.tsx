import {Dialog, DialogContent, DialogHeader, DialogTitle} from "@/components/ui/dialog.tsx";
import {useTranslation} from "react-i18next";
import BookForm from "@/components/BookForm.tsx";
import type {CreateSavedBook, SavedBook} from "@/types.ts";

interface BookEditDialogProps {
    bookToEdit?: SavedBook
    onEdit?: (book: CreateSavedBook) => void
    open: boolean,
    onOpenChange: (open: boolean) => void
}

const BookEditDialog = ({bookToEdit, onEdit, open, onOpenChange}: BookEditDialogProps) => {
    const {t} = useTranslation('pages')

    return (
        <Dialog open={open} onOpenChange={onOpenChange} defaultOpen={true}>
            <DialogContent className="min-w-[80%] rounded-xl sm:rounded-4xl p-4 max-h-[90dvh] overflow-y-scroll">
                <div className="min-w-0">
                    <DialogHeader>
                        <DialogTitle className="font-heading text-xl sm:text-4xl">
                            {t('books.form.editTitle')}
                        </DialogTitle>
                    </DialogHeader>
                </div>

                {bookToEdit &&
                    <BookForm
                        buttonText={t('actions.edit', {ns: "common"})}
                        helmetSearch={false}
                        headless={true}
                        cycle_id=""
                        bookToEdit={bookToEdit}
                        onBookAdded={(book) => {
                            if (book)
                                onEdit?.(book)
                            }
                        }
                    />
                }
            </DialogContent>
        </Dialog>
    )
}

export default BookEditDialog