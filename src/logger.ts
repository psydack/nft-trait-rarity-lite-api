import pino from 'pino';

export const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  transport: process.env.NODE_ENV === 'production'
    ? undefined
    : {
        target: 'pino-pretty',
        options: { colorize: true, translateTime: 'SYS:standard' }
      }
});

export const metrics = {
  cacheHit: 0,
  cacheMiss: 0,
  paymentAccepted: 0,
  paymentRejected: 0
};
