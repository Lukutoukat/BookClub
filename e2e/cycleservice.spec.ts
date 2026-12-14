import { randomUUID } from 'node:crypto'
import { expect, test, type APIRequestContext } from '@playwright/test'

const apiBaseUrl = process.env.PLAYWRIGHT_API_URL ?? 'http://backend:3003'
const dayMs = 24 * 60 * 60 * 1000

type CycleFixture = {
  headers: { Authorization: string }
  bookclubId: string
  inviteCode: string
  cleanup: () => Promise<void>
}

async function createOwnerFixture(request: APIRequestContext): Promise<CycleFixture> {
  const suffix = randomUUID()
  const userName = `cycle-e2e-${suffix}`
  const password = 'CycleE2ePassword123'

  const registration = await request.post(`${apiBaseUrl}/api/users`, {
    data: {
      email: `${userName}@example.test`,
      name: userName,
      password
    }
  })
  expect(registration.status()).toBe(200)

  const login = await request.post(`${apiBaseUrl}/api/login`, {
    data: { username: userName, password }
  })
  expect(login.status()).toBe(200)
  const token = (await login.json()).token as string
  const headers = { Authorization: `Bearer ${token}` }

  const clubResponse = await request.post(`${apiBaseUrl}/api/bookclubs`, {
    headers,
    data: { name: `Cycle E2E ${suffix}` }
  })
  expect(clubResponse.status()).toBe(200)
  const club = await clubResponse.json()

  return {
    headers,
    bookclubId: club.id as string,
    inviteCode: club.invite_code as string,
    cleanup: async () => {
      const deleteClub = await request.delete(`${apiBaseUrl}/api/bookclubs/${club.id}`, { headers })
      expect(deleteClub.status()).toBe(204)

      const deleteUser = await request.delete(`${apiBaseUrl}/api/users`, { headers })
      expect(deleteUser.status()).toBe(200)
    }
  }
}

function cycleDates(proposalDays = 2, votingDays = 4) {
  const now = Date.now()
  return {
    proposalEnd: new Date(now + proposalDays * dayMs).toISOString(),
    votingEnd: new Date(now + votingDays * dayMs).toISOString()
  }
}

async function createCycle(
  request: APIRequestContext,
  fixture: CycleFixture,
  overrides: Record<string, unknown> = {}
) {
  return request.post(`${apiBaseUrl}/api/cycles`, {
    headers: fixture.headers,
    data: {
      bookclub_id: fixture.bookclubId,
      ...cycleDates(),
      ...overrides
    }
  })
}

async function createVotedCycle(request: APIRequestContext, fixture: CycleFixture) {
  const suffix = randomUUID()
  const createResponse = await createCycle(request, fixture, { votingSystem: 'binary' })
  expect(createResponse.status()).toBe(200)
  const cycle = await createResponse.json()

  const bookResponse = await request.post(`${apiBaseUrl}/api/books/${cycle.id}`, {
    headers: fixture.headers,
    data: {
      name: `Cycle E2E Book ${suffix}`,
      author: 'E2E Author',
      year: 2026
    }
  })
  expect(bookResponse.status()).toBe(200)

  const proposalsResponse = await request.get(`${apiBaseUrl}/api/propose/${cycle.id}`, {
    headers: fixture.headers
  })
  expect(proposalsResponse.status()).toBe(200)
  const proposals = await proposalsResponse.json()
  expect(proposals).toHaveLength(1)

  const enterVoting = await request.put(`${apiBaseUrl}/api/cycles/${cycle.id}`, {
    headers: fixture.headers,
    data: {
      proposalEnd: new Date(Date.now() - dayMs).toISOString(),
      votingEnd: new Date(Date.now() + 5 * dayMs).toISOString()
    }
  })
  expect(enterVoting.status()).toBe(200)

  const voteResponse = await request.post(`${apiBaseUrl}/api/vote`, {
    headers: fixture.headers,
    data: { proposal_id: proposals[0].proposal_id, weight: 1 }
  })
  expect(voteResponse.status()).toBe(200)

  return cycle
}

test('cycle creation returns the created cycle ID and configured voting system', async ({
  request
}) => {
  const fixture = await createOwnerFixture(request)

  try {
    const response = await createCycle(request, fixture, { votingSystem: 'binary' })

    expect(response.status()).toBe(200)
    expect(await response.json()).toMatchObject({
      id: expect.any(String),
      bookclub_id: fixture.bookclubId,
      votingSystem: 'binary'
    })
  } finally {
    await fixture.cleanup()
  }
})

test('cycle reads return an empty list and null latest cycle before creation', async ({
  request
}) => {
  const fixture = await createOwnerFixture(request)

  try {
    const listResponse = await request.get(`${apiBaseUrl}/api/cycles/${fixture.bookclubId}`, {
      headers: fixture.headers
    })
    expect(listResponse.status()).toBe(200)
    expect(await listResponse.json()).toEqual([])

    const latestResponse = await request.get(
      `${apiBaseUrl}/api/cycles/latest/${fixture.bookclubId}`,
      { headers: fixture.headers }
    )
    expect(latestResponse.status()).toBe(200)
    expect(await latestResponse.json()).toBeNull()
  } finally {
    await fixture.cleanup()
  }
})

test('cycle reads return the created cycle as the latest cycle and list entry', async ({
  request
}) => {
  const fixture = await createOwnerFixture(request)

  try {
    const createResponse = await createCycle(request, fixture, { votingSystem: 'binary' })
    expect(createResponse.status()).toBe(200)
    const cycle = await createResponse.json()

    const listResponse = await request.get(`${apiBaseUrl}/api/cycles/${fixture.bookclubId}`, {
      headers: fixture.headers
    })
    expect(listResponse.status()).toBe(200)
    expect(await listResponse.json()).toEqual([cycle])

    const latestResponse = await request.get(
      `${apiBaseUrl}/api/cycles/latest/${fixture.bookclubId}`,
      { headers: fixture.headers }
    )
    expect(latestResponse.status()).toBe(200)
    expect(await latestResponse.json()).toEqual(cycle)
  } finally {
    await fixture.cleanup()
  }
})

test('cycle listing and latest-cycle endpoint return newest cycle first', async ({ request }) => {
  const fixture = await createOwnerFixture(request)

  try {
    const firstResponse = await createCycle(request, fixture)
    expect(firstResponse.status()).toBe(200)
    const firstCycle = await firstResponse.json()

    await new Promise((resolve) => setTimeout(resolve, 25))
    const secondResponse = await createCycle(request, fixture, {
      ...cycleDates(3, 5),
      votingSystem: 'binary'
    })
    expect(secondResponse.status()).toBe(200)
    const secondCycle = await secondResponse.json()

    const listResponse = await request.get(`${apiBaseUrl}/api/cycles/${fixture.bookclubId}`, {
      headers: fixture.headers
    })
    expect(listResponse.status()).toBe(200)
    expect(await listResponse.json()).toEqual([secondCycle, firstCycle])

    const latestResponse = await request.get(
      `${apiBaseUrl}/api/cycles/latest/${fixture.bookclubId}`,
      { headers: fixture.headers }
    )
    expect(latestResponse.status()).toBe(200)
    expect(await latestResponse.json()).toEqual(secondCycle)
  } finally {
    await fixture.cleanup()
  }
})

test('cycle creation validates required fields, dates, and voting system', async ({ request }) => {
  const fixture = await createOwnerFixture(request)

  try {
    const requiredFields = await request.post(`${apiBaseUrl}/api/cycles`, {
      headers: fixture.headers,
      data: { bookclub_id: fixture.bookclubId }
    })
    expect(requiredFields.status()).toBe(400)
    expect(await requiredFields.json()).toEqual({
      error: 'bookclub_id, proposalEnd, and votingEnd are required!'
    })

    const invalidDates = await createCycle(request, fixture, { proposalEnd: 'not-a-date' })
    expect(invalidDates.status()).toBe(400)
    expect(await invalidDates.json()).toEqual({ error: 'Invalid cycle date!' })

    const reversedDates = await createCycle(request, fixture, {
      ...cycleDates(5, 6),
      votingEnd: cycleDates(2, 3).votingEnd
    })
    expect(reversedDates.status()).toBe(400)
    expect(await reversedDates.json()).toEqual({
      error: 'Voting end must be after proposal end!'
    })

    const invalidSystem = await createCycle(request, fixture, { votingSystem: 'unsupported' })
    expect(invalidSystem.status()).toBe(400)
    expect(await invalidSystem.json()).toEqual({ error: 'Invalid voting system!' })
  } finally {
    await fixture.cleanup()
  }
})

test('cycle creation defaults the voting system when it is omitted', async ({ request }) => {
  const fixture = await createOwnerFixture(request)

  try {
    const response = await createCycle(request, fixture)

    expect(response.status()).toBe(200)
    expect((await response.json()).votingSystem).toBe('three-level')
  } finally {
    await fixture.cleanup()
  }
})

test('cycle updates validate changes and preserve fields that are not updated', async ({
  request
}) => {
  const fixture = await createOwnerFixture(request)

  try {
    const creation = await createCycle(request, fixture, { votingSystem: 'binary' })
    expect(creation.status()).toBe(200)
    const cycle = await creation.json()

    const emptyUpdate = await request.put(`${apiBaseUrl}/api/cycles/${cycle.id}`, {
      headers: fixture.headers,
      data: {}
    })
    expect(emptyUpdate.status()).toBe(400)
    expect(await emptyUpdate.json()).toEqual({
      error: 'At least one cycle field must be provided!'
    })

    const invalidDate = await request.put(`${apiBaseUrl}/api/cycles/${cycle.id}`, {
      headers: fixture.headers,
      data: { proposalEnd: 'invalid-date' }
    })
    expect(invalidDate.status()).toBe(400)
    expect(await invalidDate.json()).toEqual({ error: 'Invalid cycle date!' })

    const invalidSystem = await request.put(`${apiBaseUrl}/api/cycles/${cycle.id}`, {
      headers: fixture.headers,
      data: { votingSystem: 'unsupported' }
    })
    expect(invalidSystem.status()).toBe(400)

    const reversedDates = await request.put(`${apiBaseUrl}/api/cycles/${cycle.id}`, {
      headers: fixture.headers,
      data: {
        ...cycleDates(5, 6),
        votingEnd: cycleDates(2, 3).votingEnd
      }
    })
    expect(reversedDates.status()).toBe(400)
    expect(await reversedDates.json()).toEqual({
      error: 'Voting end must be after proposal end!'
    })

    const proposalEnd = new Date(Date.now() + dayMs).toISOString()
    const updateResponse = await request.put(`${apiBaseUrl}/api/cycles/${cycle.id}`, {
      headers: fixture.headers,
      data: { proposalEnd }
    })
    expect(updateResponse.status()).toBe(200)
    expect(await updateResponse.json()).toMatchObject({
      id: cycle.id,
      proposalEnd,
      votingEnd: cycle.votingEnd,
      votingSystem: 'binary'
    })

    const missingCycle = await request.put(`${apiBaseUrl}/api/cycles/${randomUUID()}`, {
      headers: fixture.headers,
      data: { proposalEnd }
    })
    expect(missingCycle.status()).toBe(404)
    expect(await missingCycle.json()).toEqual({ error: 'Cycle not found' })
  } finally {
    await fixture.cleanup()
  }
})

test('date-only and unchanged voting-system updates preserve existing votes', async ({
  request
}) => {
  const fixture = await createOwnerFixture(request)

  try {
    const cycle = await createVotedCycle(request, fixture)

    const dateUpdate = await request.put(`${apiBaseUrl}/api/cycles/${cycle.id}`, {
      headers: fixture.headers,
      data: { votingEnd: new Date(Date.now() + 6 * dayMs).toISOString() }
    })
    expect(dateUpdate.status()).toBe(200)

    const sameSystemUpdate = await request.put(`${apiBaseUrl}/api/cycles/${cycle.id}`, {
      headers: fixture.headers,
      data: { votingSystem: 'binary' }
    })
    expect(sameSystemUpdate.status()).toBe(200)

    const votes = await request.get(`${apiBaseUrl}/api/vote/${cycle.id}`, {
      headers: fixture.headers
    })
    expect(votes.status()).toBe(200)
    expect(await votes.json()).toHaveLength(1)
  } finally {
    await fixture.cleanup()
  }
})

test('changing voting system clears votes for the cycle', async ({ request }) => {
  const fixture = await createOwnerFixture(request)

  try {
    const cycle = await createVotedCycle(request, fixture)

    const systemChange = await request.put(`${apiBaseUrl}/api/cycles/${cycle.id}`, {
      headers: fixture.headers,
      data: { votingSystem: 'three-level' }
    })
    expect(systemChange.status()).toBe(200)
    expect((await systemChange.json()).votingSystem).toBe('three-level')

    const votes = await request.get(`${apiBaseUrl}/api/vote/${cycle.id}`, {
      headers: fixture.headers
    })
    expect(votes.status()).toBe(200)
    expect(await votes.json()).toEqual([])
  } finally {
    await fixture.cleanup()
  }
})

test('cycle endpoints enforce authentication, membership, and admin permissions', async ({
  request
}) => {
  const fixture = await createOwnerFixture(request)
  const suffix = randomUUID()
  const outsiderName = `cycle-outsider-${suffix}`
  const password = 'CycleE2ePassword123'
  let outsiderHeaders: { Authorization: string } | undefined

  try {
    const registration = await request.post(`${apiBaseUrl}/api/users`, {
      data: {
        email: `${outsiderName}@example.test`,
        name: outsiderName,
        password
      }
    })
    expect(registration.status()).toBe(200)

    const login = await request.post(`${apiBaseUrl}/api/login`, {
      data: { username: outsiderName, password }
    })
    expect(login.status()).toBe(200)
    const outsiderToken = (await login.json()).token as string
    outsiderHeaders = { Authorization: `Bearer ${outsiderToken}` }

    const unauthenticated = await request.get(
      `${apiBaseUrl}/api/cycles/latest/${fixture.bookclubId}`
    )
    expect(unauthenticated.status()).toBe(401)

    const outsiderRead = await request.get(`${apiBaseUrl}/api/cycles/${fixture.bookclubId}`, {
      headers: outsiderHeaders
    })
    expect(outsiderRead.status()).toBe(400)

    const outsiderCreate = await request.post(`${apiBaseUrl}/api/cycles`, {
      headers: outsiderHeaders,
      data: {
        bookclub_id: fixture.bookclubId,
        ...cycleDates()
      }
    })
    expect(outsiderCreate.status()).toBe(400)

    const memberJoin = await request.post(`${apiBaseUrl}/api/bookclubmembers`, {
      headers: outsiderHeaders,
      data: { invite_code: fixture.inviteCode }
    })
    expect(memberJoin.status()).toBe(200)

    const memberCreate = await request.post(`${apiBaseUrl}/api/cycles`, {
      headers: outsiderHeaders,
      data: {
        bookclub_id: fixture.bookclubId,
        ...cycleDates()
      }
    })
    expect(memberCreate.status()).toBe(403)

    const ownerCycleResponse = await createCycle(request, fixture)
    expect(ownerCycleResponse.status()).toBe(200)
    const ownerCycle = await ownerCycleResponse.json()

    const memberUpdate = await request.put(`${apiBaseUrl}/api/cycles/${ownerCycle.id}`, {
      headers: outsiderHeaders,
      data: { votingSystem: 'binary' }
    })
    expect(memberUpdate.status()).toBe(403)
  } finally {
    if (outsiderHeaders) {
      await request.delete(
        `${apiBaseUrl}/api/bookclubmembers/${fixture.bookclubId}`,
        { headers: outsiderHeaders }
      )
      const deleteMember = await request.delete(`${apiBaseUrl}/api/users`, {
        headers: outsiderHeaders
      })
      expect(deleteMember.status()).toBe(200)
    }
    await fixture.cleanup()
  }
})

test('changing voting system without proposals updates the cycle successfully', async ({
  request
}) => {
  const fixture = await createOwnerFixture(request)

  try {
    const creation = await createCycle(request, fixture, { votingSystem: 'binary' })
    expect(creation.status()).toBe(200)
    const cycle = await creation.json()

    const update = await request.put(`${apiBaseUrl}/api/cycles/${cycle.id}`, {
      headers: fixture.headers,
      data: { votingSystem: 'three-level' }
    })
    expect(update.status()).toBe(200)
    expect((await update.json()).votingSystem).toBe('three-level')
  } finally {
    await fixture.cleanup()
  }
})
