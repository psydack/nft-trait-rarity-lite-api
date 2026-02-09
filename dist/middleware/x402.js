"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildPaymentVerifier = buildPaymentVerifier;
exports.requirePayment = requirePayment;
const logger_1 = require("../logger");
function buildPaymentVerifier() {
    return {
        verify: (request) => {
            const header = request.headers['x-payment'] || request.headers['payment-signature'];
            if (!header || typeof header !== 'string') {
                return { ok: false, reason: 'missing_payment_header' };
            }
            try {
                const decoded = Buffer.from(header, 'base64').toString('utf-8');
                const parsed = JSON.parse(decoded);
                if (!parsed || parsed.scheme !== 'exact') {
                    return { ok: false, reason: 'invalid_scheme' };
                }
                if (!parsed.payload?.signature || !parsed.payload?.authorization) {
                    return { ok: false, reason: 'invalid_payload' };
                }
                return { ok: true };
            }
            catch {
                return { ok: false, reason: 'invalid_header_format' };
            }
        }
    };
}
async function requirePayment(request, reply, config, verifier) {
    if (config.x402Disabled) {
        return;
    }
    const check = verifier.verify(request);
    if (check.ok) {
        logger_1.metrics.paymentAccepted += 1;
        return;
    }
    logger_1.metrics.paymentRejected += 1;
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
