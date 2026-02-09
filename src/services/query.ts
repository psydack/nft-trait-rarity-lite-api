import { LRUCache } from 'lru-cache';
import { RarityDb } from '../db';
import { ApiError } from '../errors';
import { metrics } from '../logger';
import { BatchResult, RarityResult } from '../types';
import { METHOD_ID, computeRarityScore } from './rarity';

type QueryOptions = {
  includeTraitBreakdown?: boolean;
  includeTopTraits?: boolean;
  strict?: boolean;
};

const cache = new LRUCache<string, RarityResult>({ max: 1000, ttl: 60_000 });

function cacheKey(chainId: number, collection: string, tokenId: string, options: QueryOptions) {
  return `${chainId}:${collection}:${tokenId}:${options.includeTraitBreakdown}:${options.includeTopTraits}:${options.strict}`;
}

export function getRarityForToken(
  db: RarityDb,
  chainId: number,
  collection: string,
  tokenId: string,
  options: QueryOptions = {}
): RarityResult {
  const normalizedOptions: Required<QueryOptions> = {
    includeTraitBreakdown: options.includeTraitBreakdown ?? true,
    includeTopTraits: options.includeTopTraits ?? true,
    strict: options.strict ?? true
  };

  const key = cacheKey(chainId, collection, tokenId, normalizedOptions);
  const cached = cache.get(key);
  if (cached) {
    metrics.cacheHit += 1;
    return cached;
  }
  metrics.cacheMiss += 1;

  const stats = db.getCollectionStats(chainId, collection);
  if (!stats) {
    throw new ApiError('COLLECTION_NOT_INDEXED', 422, 'Collection is not indexed');
  }

  const token = db.getToken(chainId, collection, tokenId);
  if (!token) {
    throw new ApiError('TOKEN_NOT_FOUND', 404, 'Token not found in indexed collection');
  }

  const flags: string[] = [];
  if (token.unrevealed) {
    flags.push('UNREVEALED_METADATA');
  }
  if (token.dynamic) {
    flags.push('DYNAMIC_METADATA');
  }

  if (normalizedOptions.strict && (token.unrevealed || token.dynamic)) {
    throw new ApiError('UNREVEALED_OR_DYNAMIC', 409, 'Token metadata is unrevealed or dynamic', { flags });
  }

  const traitCounts = token.traits.map((t) => ({
    traitType: t.traitType,
    value: t.value,
    count: db.getTraitCount(chainId, collection, t.traitType, t.value)
  }));

  const { score, breakdown } = computeRarityScore(stats.collectionSize, traitCounts);
  const topTraits = [...breakdown].sort((a, b) => b.scoreContribution - a.scoreContribution).slice(0, 5);

  const result: RarityResult = {
    chainId,
    collection,
    tokenId,
    method: {
      id: METHOD_ID,
      description: 'Sum of inverse trait frequencies across token traits'
    },
    collectionSize: stats.collectionSize,
    computedAt: stats.computedAt || new Date().toISOString(),
    metadata: {
      source: token.source,
      asOfBlock: token.asOfBlock,
      tokenUri: token.tokenUri
    },
    rarityScore: Number(score.toFixed(8)),
    rarityRank: token.rarityRank,
    percentile: token.percentile,
    flags
  };

  if (normalizedOptions.includeTraitBreakdown) {
    result.traitBreakdown = breakdown;
  }
  if (normalizedOptions.includeTopTraits) {
    result.topTraits = topTraits;
  }

  cache.set(key, result);
  return result;
}

export function getRarityBatch(
  db: RarityDb,
  chainId: number,
  collection: string,
  tokenIds: string[],
  options: QueryOptions
): BatchResult {
  const results = tokenIds.map((tokenId) => {
    try {
      const one = getRarityForToken(db, chainId, collection, tokenId, {
        includeTraitBreakdown: options.includeTraitBreakdown,
        includeTopTraits: options.includeTopTraits,
        strict: options.strict
      });
      return {
        tokenId,
        rarityRank: one.rarityRank,
        percentile: one.percentile,
        rarityScore: one.rarityScore
      };
    } catch (err) {
      const apiErr = err as ApiError;
      return {
        tokenId,
        error: {
          code: apiErr.code || 'INTERNAL',
          message: apiErr.message || 'Internal server error'
        }
      };
    }
  });

  return { chainId, collection, results };
}
