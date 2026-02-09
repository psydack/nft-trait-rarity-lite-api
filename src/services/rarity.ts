import { TraitBreakdownItem } from '../types';

export const METHOD_ID = 'trait_freq_inverse_sum_v1' as const;

export function computeRarityScore(collectionSize: number, traitCounts: Array<{ traitType: string; value: string; count: number }>): {
  score: number;
  breakdown: TraitBreakdownItem[];
} {
  const breakdown = traitCounts.map((item) => {
    const frequency = item.count / collectionSize;
    const scoreContribution = frequency > 0 ? 1 / frequency : 0;

    return {
      traitType: item.traitType,
      value: item.value,
      count: item.count,
      frequency,
      scoreContribution
    };
  });

  const score = breakdown.reduce((sum, item) => sum + item.scoreContribution, 0);
  return { score, breakdown };
}

export function rankByScore(rows: Array<{ tokenId: string; score: number }>): Array<{ tokenId: string; score: number; rank: number; percentile: number }> {
  const sorted = [...rows].sort((a, b) => {
    if (b.score !== a.score) {
      return b.score - a.score;
    }

    const aNum = BigInt(a.tokenId);
    const bNum = BigInt(b.tokenId);
    return aNum < bNum ? -1 : aNum > bNum ? 1 : 0;
  });

  const total = sorted.length;
  return sorted.map((row, index) => {
    const rank = index + 1;
    const percentile = total <= 1 ? 100 : Number((((total - rank) / (total - 1)) * 100).toFixed(4));
    return {
      tokenId: row.tokenId,
      score: Number(row.score.toFixed(8)),
      rank,
      percentile
    };
  });
}

export function hasUnrevealedTraits(traits: Array<{ traitType: string; value: string }>): boolean {
  return traits.some((t) => {
    const v = t.value.toLowerCase();
    return v.includes('unrevealed') || v.includes('hidden') || v.includes('placeholder') || v.includes('unknown');
  });
}
