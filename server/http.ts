import type { RequestHandler } from 'express'
import type { User } from '../src/services/storage'
declare global {
  namespace Express {
    interface Locals {
      user: User
    }
  }
}
export class Problem extends Error {
  constructor(
    readonly status: number,
    message = 'Некорректные данные.',
  ) {
    super(message)
  }
}
export function check(value: unknown, status = 400, message?: string): asserts value {
  if (!value) throw new Problem(status, message)
}
export function nonempty(value: unknown, max = 20000): value is string {
  return typeof value === 'string' && value.length <= max && !!value.trim() && !value.includes('\0')
}
export const authenticated: RequestHandler = (_, res, next) => {
  check(res.locals.user, 401, 'Войдите в систему.')
  next()
}
export const teacher: RequestHandler = (_, res, next) => {
  check(res.locals.user, 401)
  check(res.locals.user.role === 'teacher', 403)
  next()
}
