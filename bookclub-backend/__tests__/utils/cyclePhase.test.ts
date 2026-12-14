import { getCyclePhase, parseCycleDate } from '../../utils/cyclePhase.ts'

describe('getCyclePhase', () => {
  const now = new Date('2026-06-15T12:00:00.000Z')

  it('returns over when voting has ended, including at the exact end time', () => {
    expect(getCyclePhase({
      proposalEnd: '2026-06-10T00:00:00.000Z',
      votingEnd: now
    }, now)).toBe('over')
  })

  it('returns voting when proposal has ended but voting has not', () => {
    expect(getCyclePhase({
      proposalEnd: '2026-06-10T00:00:00.000Z',
      votingEnd: '2026-06-20T00:00:00.000Z'
    }, now)).toBe('voting')
  })

  it('returns proposal when dates are absent or still in the future', () => {
    expect(getCyclePhase({ proposalEnd: null, votingEnd: null }, now)).toBe('proposal')
    expect(getCyclePhase({
      proposalEnd: '2026-06-20T00:00:00.000Z',
      votingEnd: '2026-06-25T00:00:00.000Z'
    }, now)).toBe('proposal')
  })
})

describe('parseCycleDate', () => {
  it('returns valid Date values unchanged and rejects invalid Date values', () => {
    const validDate = new Date('2026-06-15T12:00:00.000Z')
    expect(parseCycleDate(validDate)).toBe(validDate)
    expect(parseCycleDate(new Date(Number.NaN))).toBeNull()
  })

  it.each([undefined, null, 123, {}, '', '   ', 'not-a-date'])(
    'rejects invalid date input %s',
    (value) => {
      expect(parseCycleDate(value)).toBeNull()
    }
  )

  it('parses valid date strings', () => {
    expect(parseCycleDate('2026-06-15T12:00:00.000Z')).toEqual(
      new Date('2026-06-15T12:00:00.000Z')
    )
  })
})
