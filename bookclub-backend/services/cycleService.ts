import * as z from 'zod'
import {prisma} from "../db.ts"

const newCycleSchema = z.object({
  bookclub_id: z.string().uuid(),
  proposalEnd: z.coerce.date(),
  votingEnd: z.coerce.date(),
  votingSystem: z.enum(["three-level", "binary"]).optional()
})

const cycleSchema = newCycleSchema.extend({
    id: z.string(),
    createdAt: z.date()
})

const updateCycleSchema = z.object({
  bookclub_id: z.string().uuid().optional(),
  proposalEnd: z.coerce.date().optional(),
  votingEnd: z.coerce.date().optional(),
  votingSystem: z.enum(["three-level", "binary"]).optional(),
  createdAt: z.date().optional()
})

export type newCycle = z.infer<typeof newCycleSchema>
export type Cycle = z.infer<typeof cycleSchema>
export type updateCycle = z.infer<typeof updateCycleSchema>


export function parseCycle(cycle: unknown): Cycle | undefined {
    const parseResult = cycleSchema.safeParse(cycle)
    return parseResult.success ? parseResult.data : undefined
}

export function parseNewCycle(cycle: unknown): newCycle | undefined {
    const parseResult = newCycleSchema.safeParse(cycle)
    return parseResult.success ? parseResult.data : undefined
}


export async function createCycle(newCycle: newCycle): Promise<Cycle> {
    console.log(newCycle)
  const createdCycle = await prisma.cycle.create({
    data: {
      bookclub_id: newCycle.bookclub_id,
      proposalEnd: newCycle.proposalEnd,
      votingEnd: newCycle.votingEnd,
      ...(newCycle.votingSystem !== undefined && {
        votingSystem: newCycle.votingSystem,
      }),
    },
  });

  const votingSystem =
    createdCycle.votingSystem === "three-level" ||
    createdCycle.votingSystem === "binary"
      ? createdCycle.votingSystem
      : undefined;

  return cycleSchema.parse({
    ...createdCycle,
    votingSystem,
  });
}

export async function getCyclesByBookclub(
  bookclubId: string,
  _userId: string | undefined,
  limit: number | undefined
) {
  return prisma.cycle.findMany({
    take: limit,
    where: {
      bookclub_id: bookclubId
    },
    orderBy: {
      createdAt: 'desc'
    }
  })
}

export async function getLatestCycleByBookclub(bookclubId: string) {
  return prisma.cycle.findFirst({
    where: { bookclub_id: bookclubId },
    orderBy: { createdAt: 'desc' }
  })
}

export async function updateCycle(
  id: string,
  _userId: string | undefined,
  updateData: unknown
) {
  const parsed = updateCycleSchema.safeParse(updateData)
  if (!parsed.success) {
    const hasDateError = parsed.error.issues.some(
      (issue) =>
        (issue.path[0] === 'proposalEnd' || issue.path[0] === 'votingEnd') &&
        issue.code === 'invalid_type'
    )
    return {
      error: hasDateError
        ? 'Invalid cycle date!'
        : parsed.error.issues[0]?.message ?? 'Invalid cycle data!',
      status: 400 as const
    }
  }

  const { proposalEnd, votingEnd, votingSystem } = parsed.data
  const hasProposalEnd = proposalEnd !== undefined
  const hasVotingEnd = votingEnd !== undefined
  const hasVotingSystem = votingSystem !== undefined

  if (!hasProposalEnd && !hasVotingEnd && !hasVotingSystem) {
    return {
      error: 'At least one cycle field must be provided!',
      status: 400 as const
    }
  }

  const cycle = await prisma.cycle.findUnique({
    where: { id }
  })

  if (!cycle) {
    return { error: 'Cycle not found', status: 404 as const }
  }

	const nextProposalEnd = proposalEnd ?? (cycle.proposalEnd ? new Date(cycle.proposalEnd) : null)
	const nextVotingEnd = votingEnd ?? (cycle.votingEnd ? new Date(cycle.votingEnd) : null)
	
	if (
		!nextProposalEnd ||
		!nextVotingEnd ||
		Number.isNaN(nextProposalEnd.getTime()) ||
		Number.isNaN(nextVotingEnd.getTime()) ||
		nextProposalEnd >= nextVotingEnd
	) {

    return {
      error: 'Voting end must be after proposal end!',
      status: 400 as const
    }
  }

  const votingSystemChanged =
    hasVotingSystem && votingSystem !== cycle.votingSystem

  const updated = await prisma.$transaction(async (transaction) => {
    if (votingSystemChanged) {
      const proposals = await transaction.bookProposed.findMany({
        where: { cycle_id: id },
        select: { id: true }
      })
      await transaction.bookVoted.deleteMany({
        where: {
          proposal_id: { in: proposals.map((proposal) => proposal.id) }
        }
      })
    }

    return transaction.cycle.update({
      where: { id },
      data: {
        ...(hasProposalEnd && { proposalEnd }),
        ...(hasVotingEnd && { votingEnd }),
        ...(hasVotingSystem && { votingSystem })
      }
    })
  })

  return { ok: true as const, updated }
}
