"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReservoirProvider = void 0;
const undici_1 = require("undici");
const errors_1 = require("../errors");
class ReservoirProvider {
    apiKey;
    baseUrl;
    constructor(apiKey, baseUrl = 'https://api.reservoir.tools') {
        this.apiKey = apiKey;
        this.baseUrl = baseUrl;
    }
    async *getCollectionTokens(chainId, collection) {
        if (chainId !== 1 && !this.baseUrl.includes('base')) {
            throw new errors_1.ApiError('BAD_REQUEST', 400, `Reservoir base URL "${this.baseUrl}" is configured for Ethereum-like host. For chainId ${chainId}, set RESERVOIR_BASE_URL to a compatible host.`);
        }
        let continuation;
        do {
            const params = new URLSearchParams({
                collection,
                limit: '200',
                includeAttributes: 'true'
            });
            if (continuation) {
                params.set('continuation', continuation);
            }
            const url = `${this.baseUrl.replace(/\/$/, '')}/tokens/v7?${params.toString()}`;
            const headers = {};
            if (this.apiKey) {
                headers['x-api-key'] = this.apiKey;
            }
            const res = await (0, undici_1.request)(url, { method: 'GET', headers });
            if (res.statusCode === 429) {
                throw new errors_1.ApiError('RATE_LIMITED', 429, 'Reservoir rate limit reached');
            }
            if (res.statusCode >= 400) {
                throw new errors_1.ApiError('INTERNAL', 500, `Reservoir returned ${res.statusCode}`);
            }
            const body = (await res.body.json());
            const tokens = body.tokens || [];
            for (const row of tokens) {
                const token = row.token;
                if (!token?.tokenId) {
                    continue;
                }
                const traits = (token.attributes || [])
                    .filter((a) => a.key && a.value)
                    .map((a) => ({ traitType: String(a.key), value: String(a.value) }));
                const unrevealed = traits.length === 0 || traits.some((t) => /unrevealed|hidden|placeholder|unknown/i.test(t.value));
                yield {
                    tokenId: token.tokenId,
                    tokenUri: token.tokenURI,
                    traits,
                    unrevealed,
                    dynamic: false
                };
            }
            continuation = body.continuation;
        } while (continuation);
    }
    async getTokenTraits(chainId, collection, tokenId) {
        if (chainId !== 1 && !this.baseUrl.includes('base')) {
            throw new errors_1.ApiError('BAD_REQUEST', 400, `Reservoir base URL "${this.baseUrl}" is configured for Ethereum-like host. For chainId ${chainId}, set RESERVOIR_BASE_URL to a compatible host.`);
        }
        const headers = {};
        if (this.apiKey) {
            headers['x-api-key'] = this.apiKey;
        }
        const url = `${this.baseUrl.replace(/\/$/, '')}/tokens/v7?tokens=${collection}:${tokenId}&includeAttributes=true`;
        const res = await (0, undici_1.request)(url, { method: 'GET', headers });
        if (res.statusCode === 429) {
            throw new errors_1.ApiError('RATE_LIMITED', 429, 'Reservoir rate limit reached');
        }
        if (res.statusCode >= 400) {
            throw new errors_1.ApiError('INTERNAL', 500, `Reservoir returned ${res.statusCode}`);
        }
        const body = (await res.body.json());
        const token = body.tokens?.[0]?.token;
        if (!token?.tokenId) {
            return null;
        }
        const traits = (token.attributes || [])
            .filter((a) => a.key && a.value)
            .map((a) => ({ traitType: String(a.key), value: String(a.value) }));
        return {
            tokenId: token.tokenId,
            tokenUri: token.tokenURI,
            traits,
            unrevealed: traits.length === 0 || traits.some((t) => /unrevealed|hidden|placeholder|unknown/i.test(t.value)),
            dynamic: false
        };
    }
}
exports.ReservoirProvider = ReservoirProvider;
