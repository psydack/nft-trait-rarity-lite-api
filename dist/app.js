"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildServer = buildServer;
const node_crypto_1 = __importDefault(require("node:crypto"));
const fastify_1 = __importDefault(require("fastify"));
const config_1 = require("./config");
const errors_1 = require("./errors");
const logger_1 = require("./logger");
const schemas_1 = require("./schemas");
const x402_1 = require("./middleware/x402");
const db_1 = require("./db");
const query_1 = require("./services/query");
function buildServer() {
    const config = (0, config_1.getConfig)();
    const app = (0, fastify_1.default)({
        loggerInstance: logger_1.logger,
        genReqId: () => node_crypto_1.default.randomUUID()
    });
    const db = new db_1.RarityDb(config.dbPath);
    const verifier = (0, x402_1.buildPaymentVerifier)();
    app.addHook('onRequest', async (request) => {
        request.startAt = process.hrtime.bigint();
    });
    app.addHook('onResponse', async (request, reply) => {
        const start = request.startAt;
        const ms = start ? Number((process.hrtime.bigint() - start) / BigInt(1_000_000)) : 0;
        app.log.info({
            requestId: request.id,
            method: request.method,
            path: request.url,
            statusCode: reply.statusCode,
            durationMs: ms,
            cacheHit: logger_1.metrics.cacheHit,
            cacheMiss: logger_1.metrics.cacheMiss
        }, 'request completed');
    });
    app.get('/health', async () => ({
        service: 'nft-trait-rarity-lite-api',
        status: 'online',
        cache: {
            hit: logger_1.metrics.cacheHit,
            miss: logger_1.metrics.cacheMiss
        }
    }));
    app.post('/nft/rarity', async (request, reply) => {
        await (0, x402_1.requirePayment)(request, reply, config, verifier);
        if (reply.sent) {
            return;
        }
        const parsed = schemas_1.rarityRequestSchema.safeParse(request.body);
        if (!parsed.success) {
            throw new errors_1.ApiError('BAD_REQUEST', 400, 'Invalid request body', parsed.error.flatten());
        }
        const { chainId, collection, tokenId, options } = parsed.data;
        const result = (0, query_1.getRarityForToken)(db, chainId, collection.toLowerCase(), tokenId, options);
        return reply.status(200).send(result);
    });
    app.post('/nft/rarity/batch', async (request, reply) => {
        await (0, x402_1.requirePayment)(request, reply, config, verifier);
        if (reply.sent) {
            return;
        }
        const parsed = schemas_1.rarityBatchRequestSchema.safeParse(request.body);
        if (!parsed.success) {
            throw new errors_1.ApiError('BAD_REQUEST', 400, 'Invalid request body', parsed.error.flatten());
        }
        const { chainId, collection, tokenIds, options } = parsed.data;
        const result = (0, query_1.getRarityBatch)(db, chainId, collection.toLowerCase(), tokenIds, options || {});
        return reply.status(200).send(result);
    });
    app.setErrorHandler((error, request, reply) => {
        const apiError = (0, errors_1.toApiError)(error);
        app.log.error({ requestId: request.id, err: error }, 'request failed');
        return reply.status(apiError.statusCode).send({
            error: {
                code: apiError.code,
                message: apiError.message,
                details: apiError.details
            }
        });
    });
    app.addHook('onClose', async () => {
        db.close();
    });
    return { app, config };
}
