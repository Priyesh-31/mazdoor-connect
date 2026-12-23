import 'dotenv/config'
import prisma from './config/db.js'
import { Prisma } from '@prisma/client'

async function check() {
  console.log('Generated Prisma client:', Prisma.prismaVersion.client)
  await prisma.$queryRaw`SELECT 1`
  console.log('Database connection: OK')
  const migrations = await prisma.$queryRaw<Array<{ migration_name: string; finished_at: Date | null; rolled_back_at: Date | null }>>`SELECT migration_name, finished_at, rolled_back_at FROM _prisma_migrations ORDER BY started_at`
  console.table(migrations)
  await prisma.workerProfile.findFirst({ select: { latitude: true, longitude: true, verificationStatus: true } })
  await prisma.user.findFirst({ select: { isBlocked: true } })
  console.log('Required worker and safety columns: OK')
}
check().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : ''
  console.error(/tenant.*not found|tenant\/user|tenant or user/i.test(message) ? 'Database pooler could not find the tenant/user. Check that the provider project is active and fully restored before verifying connection settings.' : 'Database check failed. Verify connection settings, service availability and migration history.')
  process.exitCode = 1
}).finally(() => prisma.$disconnect())

