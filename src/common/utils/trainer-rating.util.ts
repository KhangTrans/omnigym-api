export type TrainerRatingReview = {
  rating: number;
  createdAt?: Date | string | null;
};

/** Calculates the BR-056 time-weighted average for reviews in the rolling window. */
export function calculateWeightedTrainerRating(
  reviews: TrainerRatingReview[],
): number {
  if (reviews.length === 0) return 5.0;

  const now = Date.now();
  let weightedTotal = 0;
  let totalWeight = 0;

  for (const review of reviews) {
    const ageDays = review.createdAt
      ? Math.max(
          0,
          (now - new Date(review.createdAt).getTime()) / (24 * 60 * 60 * 1000),
        )
      : 0;
    const weight =
      ageDays <= 90 ? 1.0 : ageDays <= 180 ? 0.8 : ageDays <= 270 ? 0.6 : 0.4;
    weightedTotal += review.rating * weight;
    totalWeight += weight;
  }

  return totalWeight > 0
    ? Math.round((weightedTotal / totalWeight) * 10) / 10
    : 5.0;
}

/** Loads current rolling scores in one query for a set of trainers. */
export async function loadTrainerRatings(
  prisma: import('../../prisma/prisma.service').PrismaService,
  trainerIds: string[],
): Promise<Map<string, number>> {
  const ids = [...new Set(trainerIds)];
  if (!ids.length) return new Map();
  const cutoff = new Date();
  cutoff.setFullYear(cutoff.getFullYear() - 1);
  const rows = await prisma.trainerReview.findMany({
    where: { trainerId: { in: ids }, createdAt: { gte: cutoff } },
    select: { trainerId: true, rating: true, createdAt: true },
  });
  const groups = new Map<string, TrainerRatingReview[]>();
  for (const row of rows) {
    const reviews = groups.get(row.trainerId) ?? [];
    reviews.push(row);
    groups.set(row.trainerId, reviews);
  }
  return new Map(
    ids.map((id) => [id, calculateWeightedTrainerRating(groups.get(id) ?? [])]),
  );
}
