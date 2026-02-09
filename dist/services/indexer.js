"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildCollectionIndex = buildCollectionIndex;
const logger_1 = require("../logger");
const rarity_1 = require("./rarity");
async function buildCollectionIndex(db, provider, chainId, collection) {
    const tokens = [];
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
    db.saveIndex(chainId, collection, {
        collectionSize: tokens.length,
        source: 'provider'
    }, tokens);
    const ranked = (0, rarity_1.rankByScore)(tokens.map((token) => {
        const traitCounts = token.traits.map((t) => ({
            traitType: t.traitType,
            value: t.value,
            count: db.getTraitCount(chainId, collection, t.traitType, t.value)
        }));
        const { score } = (0, rarity_1.computeRarityScore)(tokens.length, traitCounts);
        return { tokenId: token.tokenId, score };
    }));
    db.saveRanks(chainId, collection, ranked);
    logger_1.logger.info({ chainId, collection, tokens: tokens.length }, 'collection indexed');
    return { chainId, collection, indexed: tokens.length };
}
