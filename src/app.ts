import crypto from 'node:crypto';
import Fastify from 'fastify';
import { getConfig } from './config';
import { toApiError, ApiError } from './errors';
import { logger, metrics } from './logger';
import { rarityBatchRequestSchema, rarityRequestSchema } from './schemas';
import { requirePayment, buildPaymentVerifier } from './middleware/x402';
import { RarityDb } from './db';
import { getRarityBatch, getRarityForToken } from './services/query';

export function buildServer() {
  const config = getConfig();

  const app = Fastify({
    loggerInstance: logger,
    genReqId: () => crypto.randomUUID()
  });

  const db = new RarityDb(config.dbPath);
  const verifier = buildPaymentVerifier();

  app.addHook('onRequest', async (request) => {
    (request as any).startAt = process.hrtime.bigint();
  });

  app.addHook('onResponse', async (request, reply) => {
    const start = (request as any).startAt as bigint | undefined;
    const ms = start ? Number((process.hrtime.bigint() - start) / BigInt(1_000_000)) : 0;
    app.log.info(
      {
        requestId: request.id,
        method: request.method,
        path: request.url,
        statusCode: reply.statusCode,
        durationMs: ms,
        cacheHit: metrics.cacheHit,
        cacheMiss: metrics.cacheMiss
      },
      'request completed'
    );
  });

  app.get('/health', async () => ({
    service: 'nft-trait-rarity-lite-api',
    status: 'online',
    cache: {
      hit: metrics.cacheHit,
      miss: metrics.cacheMiss
    }
  }));

  app.post('/nft/rarity', async (request, reply) => {
    await requirePayment(request, reply, config, verifier);
    if (reply.sent) {
      return;
    }

    const parsed = rarityRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ApiError('BAD_REQUEST', 400, 'Invalid request body', parsed.error.flatten());
    }

    const { chainId, collection, tokenId, options } = parsed.data;
    const result = getRarityForToken(db, chainId, collection.toLowerCase(), tokenId, options);
    return reply.status(200).send(result);
  });

  app.post('/nft/rarity/batch', async (request, reply) => {
    await requirePayment(request, reply, config, verifier);
    if (reply.sent) {
      return;
    }

    const parsed = rarityBatchRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ApiError('BAD_REQUEST', 400, 'Invalid request body', parsed.error.flatten());
    }

    const { chainId, collection, tokenIds, options } = parsed.data;
    const result = getRarityBatch(db, chainId, collection.toLowerCase(), tokenIds, options || {});
    return reply.status(200).send(result);
  });

  app.setErrorHandler((error, request, reply) => {
    const apiError = toApiError(error);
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
