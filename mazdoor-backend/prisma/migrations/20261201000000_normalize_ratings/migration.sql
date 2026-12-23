-- Historical releases stored a Bayesian score in ratingAvg. Store the raw
-- average/count for every worker; apply the prior only when computing ranking.
UPDATE "WorkerProfile" AS p
SET "ratingAvg" = totals.average,
    "reviewCount" = totals.count
FROM (
  SELECT profiles.id,
         COALESCE(AVG(reviews.rating), 0)::double precision AS average,
         COUNT(reviews.id)::integer AS count
  FROM "WorkerProfile" AS profiles
  LEFT JOIN "Review" AS reviews ON reviews."workerId" = profiles."userId"
  GROUP BY profiles.id
) AS totals
WHERE p.id = totals.id;
