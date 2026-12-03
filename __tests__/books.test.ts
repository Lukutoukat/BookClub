jest.mock('../db.ts', () => ({
  prisma: {
    book: {
      findMany: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn()
    },
    cycle: {
      findUnique: jest.fn()
    },
    bookClubMembers: {
      findFirst: jest.fn()
    },
    bookClub: {
      findUnique: jest.fn()
    },
    bookProposed: {
      create: jest.fn(),
      count: jest.fn()
    },
    user: {
      findUnique: jest.fn()
    }
  }
}))