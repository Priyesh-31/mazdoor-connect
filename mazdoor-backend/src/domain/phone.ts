import { z } from 'zod'

export function normalizePhone(value: string): string {
  const compact = value.replace(/[\s()-]/g, '')
  if (/^\d{10}$/.test(compact)) return `+91${compact}`
  if (/^91\d{10}$/.test(compact)) return `+${compact}`
  return compact
}

export const phoneSchema = z.string().transform(normalizePhone).pipe(z.string().regex(/^\+[1-9]\d{9,14}$/, 'Enter a valid phone number with country code.'))
