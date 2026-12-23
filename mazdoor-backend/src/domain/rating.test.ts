import { bayesianRating, bayesianRatingFromScores } from './rating.js'

describe('Bayesian worker ratings', () => {
  it('weights a small sample toward the prior', () => {
    expect(bayesianRating(5, 1)).toBeCloseTo(4.1667, 3)
  })

  it('uses the prior when there are no reviews', () => {
    expect(bayesianRatingFromScores([])).toBe(4)
  })

  it('rewards strong ratings with meaningful volume', () => {
    expect(bayesianRatingFromScores([5, 5, 5, 5, 5, 5])).toBeGreaterThan(4.4)
  })
})
