import { describe, it, expect } from 'vitest'
import { normalizeWorkerList, normalizeWorkerProfile } from './client.js'
describe('worker response contracts', () => {
  it('preserves the rate used by both cards and bookings', () => {
    const worker = normalizeWorkerProfile({ id: 'w', dailyRate: 650 })
    expect(worker.rate).toBe(650)
    expect(worker.dailyRate).toBe(650)
  })
  it('preserves total review count when only a page of reviews is returned', () => {
    const worker = normalizeWorkerProfile({ id: 'w', reviewCount: 40, reviews: [{ id: 'r', rating: 5 }] })
    expect(worker.reviewCount).toBe(40)
    expect(worker.reviews).toHaveLength(1)
  })
  it('uses the array length when no explicit count is available', () => {
    expect(normalizeWorkerProfile({ id: 'w', reviews: [{ rating: 4 }] }).reviewCount).toBe(1)
  })
  it('preserves zero distance and verification status', () => {
    expect(normalizeWorkerList({ id: 'w', distanceKm: 0, verificationStatus: 'VERIFIED' })).toMatchObject({ distanceKm: 0, verificationStatus: 'VERIFIED' })
  })
})

