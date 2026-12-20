import React, {useEffect, useState} from 'react'
import {ChevronDown, ChevronUp, Pencil, Trash2} from 'lucide-react'
import {useTranslation} from 'react-i18next'

import {bookHasOwnedByUser, bookHasProposalId, bookHasScore, type SavedBook} from '@/types'
import {type VoteFields} from '@/services/vote'
import {formatISBN} from '@/lib/isbnValidator'
import {Badge} from '@/components/ui/badge'
import {Button} from '@/components/ui/button'
import {Card, CardContent} from '@/components/ui/card'
import {Separator} from '@/components/ui/separator'
import {Label} from '@/components/ui/label'
import {RadioGroup, RadioGroupItem} from '@/components/ui/radio-group'
import {ButtonDialog} from './ButtonDialog'

const BookItem = ({
	book,
	onDelete,
	onEdit,
	isReadOnly,
	isVotingPhase,
	votingSystem = 'three-level',
	onVote,
	existingVote,
	podium
}: {
	book: SavedBook
	onDelete: (id: string) => Promise<void>
	onEdit: () => void
	isReadOnly: boolean
	isVotingPhase: boolean
	votingSystem?: string
	onVote: (bookId: string, weight: number, voteId: string | null) => Promise<void>
	existingVote?: VoteFields
	podium?: 'first' | 'second' | 'third' | null
}) => {
	const { t } = useTranslation('pages')
	const [isExpanded, setIsExpanded] = useState(false)
	const [isDeleting, setIsDeleting] = useState(false)
	const [weight, setWeight] = useState<number | null>(null)
	const [voteId, setVoteId] = useState<string | null>(null)

	const podiumClasses = {
		first: 'border-yellow-400 bg-yellow-400/20 shadow-yellow-400/40 shadow-xl',
		second: 'border-slate-300 bg-slate-300/20 shadow-slate-300/40 shadow-lg',
		third: 'border-amber-500 bg-amber-500/20 shadow-amber-500/40 shadow-lg'
	}
	useEffect(() => {
		if (isVotingPhase && existingVote) {
			setWeight(existingVote.weight ?? null)
			setVoteId(existingVote.id)
		}
	}, [isVotingPhase, existingVote])

	const handleDelete = async (e: React.MouseEvent) => {
		e.stopPropagation()
		if (!book.id) return
		setIsDeleting(true)
		try {
			await onDelete(book.id)
		} finally {
			setIsDeleting(false)
		}
	}

	const hasScore = bookHasScore(book)
	const isOwnedByUser = bookHasOwnedByUser(book) ? book.owned_by_user : true

	return (
		<Card
			className={`border-border/60 shadow-sm transition-all ${
				podium ? podiumClasses[podium] : 'bg-background/80 hover:bg-background/90'
			}`}
		>
			<CardContent className="card-content">
				<div className="flex flex-row items-start gap-4 justify-between">
					{isReadOnly && hasScore && (
						<div className="flex flex-col items-center justify-center shrink-0 w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 rounded-lg bg-primary/10 border border-primary/20 mr-3">
							<span className="font-bold text-primary text-sm sm:text-lg md:text-2xl leading-none">
								{book.score}
							</span>
							<span className="text-[8px] sm:text-[9px] md:text-[10px] text-muted-foreground uppercase">
								{t('labels.points', { ns: 'common' })}
							</span>
						</div>
					)}

					<div className="grid w-full grid-cols-1 md:grid-cols-[1fr_auto] gap-4 flex-1 cursor-pointer relative">
						<div className="flex flex-col gap-1 min-w-0">
							<div className="flex flex-wrap items-center gap-2 w-full">
								<h3 className="text-lg font-semibold text-foreground/90 break-words">
									{book.name}
								</h3>

								{book.genre && (
									<Badge variant="secondary" className="font-normal text-xs shrink-0">
										{book.genre}
									</Badge>
								)}

								{!isReadOnly && !isVotingPhase && isOwnedByUser && (
									<div className="ml-auto flex shrink-0 items-center gap-2">
										<Button
											type="button"
											variant="outline"
											size="icon"
											aria-label={t('actions.edit', { ns: 'common' })}
											title={t('actions.edit', { ns: 'common' })}
											onClick={(e: React.MouseEvent) => {
												e.stopPropagation()
												onEdit()
											}}
										>
											<Pencil className="h-4 w-4" aria-hidden="true" />
										</Button>
										<ButtonDialog
											buttonOnClick={handleDelete}
											disabled={isDeleting}
											buttonVariant="destructive"
											buttonClassName="text-destructive-foreground/90 hover:text-destructive-foreground"
											buttonText={t('actions.delete', { ns: 'common' })}
											buttonTitle={t('actions.delete', { ns: 'common' })}
											alertDialogDescription={t('books.delete.warning')}
										>
											<Trash2 className="h-4 w-4" aria-hidden="true" />
										</ButtonDialog>
									</div>
								)}
							</div>

							<div className="flex items-center text-sm text-muted-foreground gap-2 mt-1">
								<span className="font-medium text-foreground/70">{book.author}</span>
								<span>&bull;</span>
								<span>{book.year}</span>
							</div>

							<div className="mt-1">
								<Button
									type="button"
									variant="ghost"
									size="sm"
									className="h-6 px-2 text-muted-foreground hover:text-foreground"
									onClick={(e: React.MouseEvent) => {
										e.stopPropagation()
										setIsExpanded(!isExpanded)
									}}
								>
									{isExpanded ? (
										<ChevronUp className="h-4 w-4" />
									) : (
										<ChevronDown className="h-4 w-4" />
									)}
									<span className="text-xs font-medium hidden sm:inline ml-1">
										{isExpanded ? t('actions.less', { ns: 'common' }) : t('actions.more', { ns: 'common' })}
									</span>
								</Button>
							</div>
						</div>

						{isVotingPhase && (
							<div className="flex items-start justify-end shrink-0">
								<RadioGroup
									className="flex flex-col gap-2"
									value={weight?.toString() ?? ''}
									onValueChange={async (val) => {
										const w = Number(val)
										setWeight(w)
										if (!book.id) return
										if (!bookHasProposalId(book)) return

										await onVote(book.proposal_id, w, voteId ?? null)
									}}
								>
									{votingSystem === 'binary' && (
										<>
											<div className="flex items-center gap-3">
												<RadioGroupItem value="1" id={`would-${book.id}`} />
												<Label htmlFor={`would-${book.id}`} className="text-sm">
													{t('books.votes.wouldRead')}
												</Label>
											</div>
											
											<div className="flex items-center gap-3">
												<RadioGroupItem value="0" id={`wont-${book.id}`} />
												<Label htmlFor={`wont-${book.id}`} className="text-sm">
													{t('books.votes.wontRead')}
												</Label>
											</div>
										</>
									)}

									{votingSystem === 'three-level' && (
										<>
											<div className="flex items-center gap-3">
												<RadioGroupItem value="3" id={`want-${book.id}`} />
												<Label htmlFor={`want-${book.id}`} className="text-sm">
													{t('books.votes.wantToRead')}
												</Label>
											</div>
											<div className="flex items-center gap-3">
												<RadioGroupItem value="2" id={`could-${book.id}`} />
												<Label htmlFor={`could-${book.id}`} className="text-sm">
													{t('books.votes.couldRead')}
												</Label>
											</div>
											<div className="flex items-center gap-3">
												<RadioGroupItem value="0" id={`dont-${book.id}`} />
												<Label htmlFor={`dont-${book.id}`} className="text-sm">
													{t('books.votes.dontWantToRead')}
												</Label>
											</div>
										</>
									)}
								</RadioGroup>
							</div>
						)}

						{isExpanded && (
							<div className="col-span-full mt-2 animate-in fade-in slide-in-from-top-2 duration-300">
								<Separator className="mb-2 opacity-50" />
								<div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-4 text-sm">
									<div>
										<p className="text-muted-foreground text-xs uppercase tracking-wider mb-2">
											{t('books.fields.language')}
										</p>
										<p className="font-medium text-sm">{book.language}</p>
									</div>
									<div>
										<p className="text-muted-foreground text-xs uppercase tracking-wider mb-2">
											{t('books.fields.pages')}
										</p>
										<p className="font-medium text-sm">{book.pages}</p>
									</div>
									{book.isbn && (
										<div className="col-span-2">
											<p className="text-muted-foreground text-xs uppercase tracking-wider mb-2">
													{t('books.fields.isbn')}
											</p>
											<p className="font-medium font-mono text-sm">{formatISBN(book.isbn)}</p>
										</div>
									)}
								</div>

								{book.comment && (
									<div className="bg-muted/30 rounded-lg p-4 border border-border/40">
										<p className="text-sm leading-relaxed text-foreground/80">
											<span className="font-semibold text-foreground/90 mr-2">{t('books.fields.notes')}</span>
											{book.comment}
										</p>
									</div>
								)}
							</div>
						)}
					</div>
				</div>
			</CardContent>
		</Card>
	)
}

export default BookItem
