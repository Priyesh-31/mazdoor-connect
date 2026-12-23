import type { Request, Response } from 'express'
import { Prisma, type User, type WorkerProfile } from '@prisma/client'
import { createHash } from 'node:crypto'
import { z } from 'zod'
import prisma from '../config/db.js'
import { HttpError } from '../http.js'

const querySchema = z.object({
  category: z.string().max(60).optional(), location: z.string().max(200).optional(), search: z.string().max(100).optional(),
  available: z.enum(['true', 'false']).optional(),
  minRate: z.coerce.number().int().min(0).optional(), maxRate: z.coerce.number().int().min(0).optional(),
  lat: z.coerce.number().min(-90).max(90).optional(), lng: z.coerce.number().min(-180).max(180).optional(),
  radiusKm: z.coerce.number().positive().max(500).default(10),
  limit: z.coerce.number().int().min(1).max(50).default(20), cursor: z.string().max(1000).optional(),
}).refine(q => (q.lat == null) === (q.lng == null), 'Provide both latitude and longitude.')
  .refine(q => q.minRate == null || q.maxRate == null || q.minRate <= q.maxRate, 'Minimum rate exceeds maximum rate.')
type WorkerRow = WorkerProfile & { id: string; name: string; phone: string; distanceKm: number | null; rankingScore: number }

export async function getWorkers(req: Request, res: Response) {
  const { cursor, ...q } = querySchema.parse(req.query)
  const fingerprint = createHash('sha256').update(JSON.stringify(q)).digest('hex').slice(0, 16)
  let after: { score: number; id: string; filter: string } | undefined
  if (cursor) {
    try { after = z.object({ score: z.number().finite(), id: z.string().min(1), filter: z.literal(fingerprint) }).parse(JSON.parse(Buffer.from(cursor, 'base64url').toString())) }
    catch { throw new HttpError(400, 'Invalid cursor for these search filters.') }
  }
  const filters: Prisma.Sql[] = [Prisma.sql`u."isBlocked" = false AND u.role = 'WORKER'`]
  if (q.category) filters.push(Prisma.sql`p.category = ${q.category}`)
  if (q.location) filters.push(Prisma.sql`p.location ILIKE ${'%' + q.location + '%'}`)
  if (q.search) filters.push(Prisma.sql`(u.name ILIKE ${'%' + q.search + '%'} OR p.category ILIKE ${'%' + q.search + '%'} OR p.location ILIKE ${'%' + q.search + '%'})`)
  if (q.available) filters.push(Prisma.sql`p.available = ${q.available === 'true'}`)
  if (q.minRate != null) filters.push(Prisma.sql`p."dailyRate" >= ${q.minRate}`)
  if (q.maxRate != null) filters.push(Prisma.sql`p."dailyRate" <= ${q.maxRate}`)
  const hasGeo = q.lat != null && q.lng != null
  const distance = hasGeo ? Prisma.sql`
    CASE WHEN p.latitude IS NULL OR p.longitude IS NULL THEN NULL ELSE
    6371 * acos(LEAST(1.0, GREATEST(-1.0,
      sin(radians(${q.lat}::double precision)) * sin(radians(p.latitude)) +
      cos(radians(${q.lat}::double precision)) * cos(radians(p.latitude)) * cos(radians(p.longitude - ${q.lng}::double precision))
    ))) END` : Prisma.sql`NULL::double precision`
  // Review aggregates avoid mixing legacy Bayesian averages with raw averages.
  const rows = await prisma.$queryRaw<WorkerRow[]>(Prisma.sql`
    WITH candidates AS (
      SELECT u.id, u.name, u.phone, p.category, p.location, p.latitude, p.longitude, p.bio,
        p."dailyRate", p.experience, p.available, p."photoUrl", p."verificationStatus",
        COALESCE(r.average, 0)::double precision AS "ratingAvg", COALESCE(r.count, 0)::int AS "reviewCount",
        ${distance} AS "distanceKm"
      FROM "User" u JOIN "WorkerProfile" p ON p."userId" = u.id
      LEFT JOIN (SELECT "workerId", AVG(rating) AS average, COUNT(*) AS count FROM "Review" GROUP BY "workerId") r ON r."workerId" = u.id
      WHERE ${Prisma.join(filters, ' AND ')}
    ), ranked AS (
      SELECT *, ROUND((
        CASE WHEN available THEN 0.25 ELSE 0 END +
        ((20 + "ratingAvg" * "reviewCount") / (5 + "reviewCount")) / 5 * 0.5 +
        CASE WHEN "distanceKm" IS NULL THEN 0 ELSE GREATEST(0, 0.25 - "distanceKm" / 100) END
      )::numeric, 6)::double precision AS "rankingScore"
      FROM candidates ${hasGeo ? Prisma.sql`WHERE "distanceKm" <= ${q.radiusKm}` : Prisma.empty}
    )
    SELECT * FROM ranked
    ${after ? Prisma.sql`WHERE ("rankingScore" < ${after.score} OR ("rankingScore" = ${after.score} AND id > ${after.id}))` : Prisma.empty}
    ORDER BY "rankingScore" DESC, id ASC LIMIT ${q.limit + 1}
  `)
  const hasMore = rows.length > q.limit
  const workers = rows.slice(0, q.limit)
  const last = workers[workers.length - 1]
  res.json({ workers, pagination: { limit: q.limit, hasMore, nextCursor: hasMore && last ? Buffer.from(JSON.stringify({ score: last.rankingScore, id: last.id, filter: fingerprint })).toString('base64url') : null } })
}
export async function getWorkerById(req: Request, res: Response) {
  const user = await prisma.user.findFirst({
    where: { id: String(req.params.id), isBlocked: false, role: 'WORKER' },
    include: { workerProfile: true, reviewsReceived: { include: { customer: { select: { name: true } } }, orderBy: { createdAt: 'desc' }, take: 10 } },
  })
  if (!user?.workerProfile) throw new HttpError(404, 'Worker not found.')
  const aggregate = await prisma.review.aggregate({ where: { workerId: user.id }, _avg: { rating: true }, _count: { rating: true } })
  res.json({ worker: { ...formatWorker(user), ratingAvg: aggregate._avg.rating || 0, reviewCount: aggregate._count.rating, reviews: user.reviewsReceived } })
}
const profileSchema = z.object({
  category: z.string().trim().min(2).max(60).optional(), location: z.string().trim().min(2).max(200).optional(),
  bio: z.string().max(500).optional(), dailyRate: z.number().int().min(100).max(10000).optional(),
  experience: z.number().int().min(0).max(60).optional(), available: z.boolean().optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(), longitude: z.number().min(-180).max(180).nullable().optional(),
}).refine(data => (data.latitude === undefined) === (data.longitude === undefined) && (data.latitude === null) === (data.longitude === null), 'Provide both coordinates.')
export async function updateProfile(req: Request, res: Response) {
  const data = profileSchema.parse(req.body)
  const profile = await prisma.workerProfile.update({ where: { userId: req.user.id }, data })
  res.json({ message: 'Profile updated!', profile })
}
export async function toggleAvailability(req: Request, res: Response) {
  const { available } = z.object({ available: z.boolean() }).parse(req.body)
  await prisma.workerProfile.update({ where: { userId: req.user.id }, data: { available } })
  res.json({ available, message: available ? 'You are now available.' : 'You are now marked as engaged.' })
}
function formatWorker(user: User & { workerProfile: WorkerProfile | null }) {
  const profile = user.workerProfile
  return { ...profile, id: user.id, name: user.name, phone: user.phone }
}

