import { logger } from '../logger';
import { RarityDb } from '../db';
import { NftProvider } from '../providers/provider';
import { IndexedToken } from '../types';
import { computeRarityScore, rankByScore } from './rarity';

export async function buildCollectionIndex(db: RarityDb, provider: NftProvider, chainId: number, collection: string) {
  const tokens: IndexedToken[] = [];

  for await (const token of provider.getCollectionTokens(chainId, collection)) {
    tokens.push({
      tokenId: token.tokenId,
      tokenUri: token.tokenUri,
      asOfBlock: token.block,
      traits: token.traits,
      source: 'provider',
      unrevealed: token.unrevealed || false,
      dynamic: token.dynamic || false
    });
  }

  tokens.sort((a, b) => (BigInt(a.tokenId) < BigInt(b.tokenId) ? -1 : 1));

  db.saveIndex(
    chainId,
    collection,
    {
      collectionSize: tokens.length,
      source: 'provider'
    },
    tokens
  );

  const ranked = rankByScore(
    tokens.map((token) => {
      const traitCounts = token.traits.map((t) => ({
        traitType: t.traitType,
        value: t.value,
        count: db.getTraitCount(chainId, collection, t.traitType, t.value)
      }));
      const { score } = computeRarityScore(tokens.length, traitCounts);
      return { tokenId: token.tokenId, score };
    })
  );

  db.saveRanks(chainId, collection, ranked);

  logger.info({ chainId, collection, tokens: tokens.length }, 'collection indexed');
  return { chainId, collection, indexed: tokens.length };
}
