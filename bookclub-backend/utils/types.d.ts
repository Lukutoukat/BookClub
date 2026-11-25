export interface BookclubMembership {
  user_role: number | null
}

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string
        email: string
        name: string
      }
      token?: string
      membership?: BookclubMembership
    }
  }
}
export {}
