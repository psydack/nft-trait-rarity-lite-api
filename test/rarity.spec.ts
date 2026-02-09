import { describe, expect, it } from 'vitest';
import { computeRarityScore, rankByScore } from '../src/services/rarity';

describe('rarity math', () => {
  it('computes inverse-frequency sum correctly', () => {
    const { score, breakdown } = computeRarityScore(100, [
      { traitType: 'Background', value: 'Blue', count: 20 },
      { traitType: 'Eyes', value: 'Laser', count: 5 }
    ]);

    expect(score).toBeCloseTo(25, 6);
    expect(breakdown[0].frequency).toBeCloseTo(0.2, 6);
    expect(breakdown[0].scoreContribution).toBeCloseTo(5, 6);
    expect(breakdown[1].scoreContribution).toBeCloseTo(20, 6);
  });

  it('breaks rank ties by numeric tokenId ascending', () => {
    const ranked = rankByScore([
      { tokenId: '10', score: 12 },
      { tokenId: '2', score: 12 },
      { tokenId: '1', score: 13 }
    ]);

    expect(ranked.map((r) => r.tokenId)).toEqual(['1', '2', '10']);
    expect(ranked.map((r) => r.rank)).toEqual([1, 2, 3]);
  });
});