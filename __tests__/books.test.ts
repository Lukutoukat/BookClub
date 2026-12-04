it('returns 404 if cycle does not exist', async () => {
  ;(prisma.cycle.findUnique as jest.Mock).mockResolvedValue(null)

  const response = await request(app)
    .post('/api/books/1')
    .set(authHeaders())
    .send({})

  expect(response.status).toBe(404)
  expect(response.body).toEqual({ error: 'cycle not found' })
})

it('returns 400 if cycle has no associated book club', async () => {
  ;(prisma.cycle.findUnique as jest.Mock).mockResolvedValue({
    id: '1',
    bookclub_id: null
  })

  const response = await request(app)
    .post('/api/books/1')
    .set(authHeaders())
    .send({})

  expect(response.status).toBe(400)
  expect(response.body).toEqual({
    error: 'cycle has no associated book club'
  })
})

it('returns 403 if user is not a book club member', async () => {
  ;(prisma.cycle.findUnique as jest.Mock).mockResolvedValue({
    id: '1',
    bookclub_id: '1'
  })
  ;(prisma.bookClubMembers.findFirst as jest.Mock).mockResolvedValue(null)

  const response = await request(app)
    .post('/api/books/1')
    .set(authHeaders())
    .send({})

  expect(response.status).toBe(403)
  expect(response.body).toEqual({
    error: 'not a member of this book club'
  })
})

it('returns 400 if proposal limit has been reached', async () => {
  ;(prisma.cycle.findUnique as jest.Mock).mockResolvedValue({
    id: '1',
    bookclub_id: '1'
  })
  ;(prisma.bookClubMembers.findFirst as jest.Mock).mockResolvedValue({
    id: '1'
  })
  ;(prisma.bookClub.findUnique as jest.Mock).mockResolvedValue({
    proposalLimit: 2
  })
  ;(prisma.bookProposed.count as jest.Mock).mockResolvedValue(2)

  const response = await request(app)
    .post('/api/books/1')
    .set(authHeaders())
    .send({})

  expect(response.status).toBe(400)
  expect(response.body).toEqual({
    error: 'This book club has reached its proposal limit.'
  })

  expect(prisma.book.create).not.toHaveBeenCalled()
  expect(prisma.bookProposed.create).not.toHaveBeenCalled()
})

