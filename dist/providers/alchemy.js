"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AlchemyProvider = void 0;
const undici_1 = require("undici");
const errors_1 = require("../errors");
const CHAIN_HOST = {
    1: 'eth-mainnet',
    8453: 'base-mainnet',
    84532: 'base-sepolia'
};
class AlchemyProvider {
    apiKey;
    constructor(apiKey) {
        this.apiKey = apiKey;
        if (!apiKey) {
            throw new errors_1.ApiError('BAD_REQUEST', 400, 'ALCHEMY_API_KEY is required for alchemy provider');
        }
    }
    async *getCollectionTokens(chainId, collection) {
        const host = CHAIN_HOST[chainId];
        if (!host) {
            throw new errors_1.ApiError('BAD_REQUEST', 400, `Unsupported chainId for alchemy: ${chainId}`);
        }
        let pageKey;
        do {
            const params = new URLSearchParams({
                contractAddress: collection,
                withMetadata: 'true'
            });
            if (pageKey) {
                params.set('pageKey', pageKey);
            }
            const url = `https://${host}.g.alchemy.com/nft/v3/${this.apiKey}/getNFTsForCollection?${params.toString()}`;
            const res = await (0, undici_1.request)(url, { method: 'GET' });
            if (res.statusCode === 429) {
                throw new errors_1.ApiError('RATE_LIMITED', 429, 'Alchemy rate limit reached');
            }
            if (res.statusCode >= 400) {
                throw new errors_1.ApiError('INTERNAL', 500, `Alchemy returned ${res.statusCode}`);
            }
            const body = (await res.body.json());
            for (const nft of body.nfts || []) {
                if (!nft.tokenId) {
                    continue;
                }
                const tokenId = nft.tokenId.startsWith('0x') ? BigInt(nft.tokenId).toString() : nft.tokenId;
                const traits = (nft.raw?.metadata?.attributes || [])
                    .filter((a) => a.trait_type && a.value !== undefined && a.value !== null)
                    .map((a) => ({ traitType: String(a.trait_type), value: String(a.value) }));
                yield {
                    tokenId,
                    tokenUri: nft.tokenUri,
                    traits,
                    unrevealed: traits.length === 0 || traits.some((t) => /unrevealed|hidden|placeholder|unknown/i.test(t.value)),
                    dynamic: false
                };
            }
            pageKey = body.pageKey;
        } while (pageKey);
    }
    async getTokenTraits(chainId, collection, tokenId) {
        const host = CHAIN_HOST[chainId];
        if (!host) {
            throw new errors_1.ApiError('BAD_REQUEST', 400, `Unsupported chainId for alchemy: ${chainId}`);
        }
        const tokenHex = `0x${BigInt(tokenId).toString(16)}`;
        const url = `https://${host}.g.alchemy.com/nft/v3/${this.apiKey}/getNFTMetadata?contractAddress=${collection}&tokenId=${tokenHex}&tokenType=ERC721`;
        const res = await (0, undici_1.request)(url, { method: 'GET' });
        if (res.statusCode === 429) {
            throw new errors_1.ApiError('RATE_LIMITED', 429, 'Alchemy rate limit reached');
        }
        if (res.statusCode === 404) {
            return null;
        }
        if (res.statusCode >= 400) {
            throw new errors_1.ApiError('INTERNAL', 500, `Alchemy returned ${res.statusCode}`);
        }
        const body = (await res.body.json());
        const traits = (body.raw?.metadata?.attributes || [])
            .filter((a) => a.trait_type && a.value !== undefined && a.value !== null)
            .map((a) => ({ traitType: String(a.trait_type), value: String(a.value) }));
        return {
            tokenId,
            tokenUri: body.tokenUri,
            traits,
            unrevealed: traits.length === 0 || traits.some((t) => /unrevealed|hidden|placeholder|unknown/i.test(t.value)),
            dynamic: false
        };
    }
}
exports.AlchemyProvider = AlchemyProvider;
