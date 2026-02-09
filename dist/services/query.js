"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getRarityForToken = getRarityForToken;
exports.getRarityBatch = getRarityBatch;
const lru_cache_1 = require("lru-cache");
const errors_1 = require("../errors");
const logger_1 = require("../logger");
const rarity_1 = require("./rarity");
const cache = new lru_cache_1.LRUCache({ max: 1000, ttl: 60_000 });
function cacheKey(chainId, collection, tokenId, options) {
    return `${chainId}:${collection}:${tokenId}:${options.includeTraitBreakdown}:${options.includeTopTraits}:${options.strict}`;
}
function getRarityForToken(db, chainId, collection, tokenId, options = {}) {
    const normalizedOptions = {
        includeTraitBreakdown: options.includeTraitBreakdown ?? true,
        includeTopTraits: options.includeTopTraits ?? true,
        strict: options.strict ?? true
    };
    const key = cacheKey(chainId, collection, tokenId, normalizedOptions);
    const cached = cache.get(key);
    if (cached) {
        logger_1.metrics.cacheHit += 1;
        return cached;
    }
    logger_1.metrics.cacheMiss += 1;
    const stats = db.getCollectionStats(chainId, collection);
    if (!stats) {
        throw new errors_1.ApiError('COLLECTION_NOT_INDEXED', 422, 'Collection is not indexed');
    }
    const token = db.getToken(chainId, collection, tokenId);
    if (!token) {
        throw new errors_1.ApiError('TOKEN_NOT_FOUND', 404, 'Token not found in indexed collection');
    }
    const flags = [];
    if (token.unrevealed) {
        flags.push('UNREVEALED_METADATA');
    }
    if (token.dynamic) {
        flags.push('DYNAMIC_METADATA');
    }
    if (normalizedOptions.strict && (token.unrevealed || token.dynamic)) {
        throw new errors_1.ApiError('UNREVEALED_OR_DYNAMIC', 409, 'Token metadata is unrevealed or dynamic', { flags });
    }
    const traitCounts = token.traits.map((t) => ({
        traitType: t.traitType,
        value: t.value,
        count: db.getTraitCount(chainId, collection, t.traitType, t.value)
    }));
    const { score, breakdown } = (0, rarity_1.computeRarityScore)(stats.collectionSize, traitCounts);
    const topTraits = [...breakdown].sort((a, b) => b.scoreContribution - a.scoreContribution).slice(0, 5);
    const result = {
        chainId,
        collection,
        tokenId,
        method: {
            id: rarity_1.METHOD_ID,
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
function getRarityBatch(db, chainId, collection, tokenIds, options) {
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
        }
        catch (err) {
            const apiErr = err;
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
