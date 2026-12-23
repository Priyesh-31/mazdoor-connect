export function bayesianRating(
  average: number,
  count: number,
  priorAverage = 4,
  priorCount = 5,
): number {
  if (count < 0 || average < 0) {
    throw new Error('Rating inputs must be non-negative')
  }

  return ((priorAverage * priorCount) + (average * count)) / (priorCount + count)
}

export function bayesianRatingFromScores(
  ratings: readonly number[],
  priorAverage = 4,
  priorCount = 5,
): number {
  const average = ratings.length
    ? ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length
    : 0

  return bayesianRating(average, ratings.length, priorAverage, priorCount)
}
