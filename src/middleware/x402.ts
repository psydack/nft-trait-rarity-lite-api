import { FastifyReply, FastifyRequest } from 'fastify';
import { AppConfig } from '../config';
import { metrics } from '../logger';

type X402Payload = {
  x402Version: number;
  scheme: 'exact';
  network: string;
  payload: {
    authorization: {
      from: string;
      to: string;
      value: string;
      validAfter: string;
      validBefore: string;
      nonce: string;
    };
    signature: string;
  };
};

export type PaymentVerifier = {
  verify: (request: FastifyRequest) => { ok: true } | { ok: false; reason: string };
};

export function buildPaymentVerifier(): PaymentVerifier {
  return {
    verify: (request) => {
      const header = request.headers['x-payment'] || request.headers['payment-signature'];
      if (!header || typeof header !== 'string') {
        return { ok: false, reason: 'missing_payment_header' };
      }

      try {
        const decoded = Buffer.from(header, 'base64').toString('utf-8');
        const parsed = JSON.parse(decoded) as X402Payload;
        if (!parsed || parsed.scheme !== 'exact') {
          return { ok: false, reason: 'invalid_scheme' };
        }
        if (!parsed.payload?.signature || !parsed.payload?.authorization) {
          return { ok: false, reason: 'invalid_payload' };
        }
        return { ok: true };
      } catch {
        return { ok: false, reason: 'invalid_header_format' };
      }
    }
  };
}

export async function requirePayment(
  request: FastifyRequest,
  reply: FastifyReply,
  config: AppConfig,
  verifier: PaymentVerifier
) {
  if (config.x402Disabled) {
    return;
  }

  const check = verifier.verify(request);
  if (check.ok) {
    metrics.paymentAccepted += 1;
    return;
  }

  metrics.paymentRejected += 1;
  const body = {
    x402Version: 2,
    error: 'Payment required',
    reason: check.reason,
    reference: `${request.id}`,
    accepts: [
      {
        scheme: 'exact',
        network: config.x402Network,
        amount: config.x402AmountAtomic,
        payTo: config.x402PayTo,
        asset: config.x402Asset,
        token: 'USDC',
        maxTimeoutSeconds: 300,
        extra: {
          name: 'USD Coin',
          version: '2'
        }
      }
    ]
  };

  const b64 = Buffer.from(JSON.stringify(body)).toString('base64');
  return reply
    .status(402)
    .header('payment-required', b64)
    .header('cache-control', 'no-store')
    .send(body);
}
