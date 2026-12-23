import { JobStatus } from '@prisma/client'
import { assertTransition, canTransition } from './jobState.js'

describe('job state machine', () => {
  it('accepts valid transitions', () => {
    expect(canTransition(JobStatus.PENDING, JobStatus.ACCEPTED)).toBe(true)
    expect(canTransition(JobStatus.ACCEPTED, JobStatus.IN_PROGRESS)).toBe(true)
    expect(canTransition(JobStatus.IN_PROGRESS, JobStatus.COMPLETED)).toBe(true)
  })

  it('rejects invalid transitions', () => {
    expect(canTransition(JobStatus.PENDING, JobStatus.COMPLETED)).toBe(false)
    expect(() => assertTransition(JobStatus.COMPLETED, JobStatus.IN_PROGRESS)).toThrow()
  })

  it('allows idempotent status updates', () => {
    expect(canTransition(JobStatus.COMPLETED, JobStatus.COMPLETED)).toBe(true)
  })
})
