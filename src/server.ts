import { buildServer } from './app';

async function main() {
  const { app, config } = buildServer();

  try {
    await app.listen({ port: config.appPort || config.port, host: config.host });
    app.log.info({ port: config.appPort || config.port, host: config.host }, 'server started');
  } catch (err) {
    app.log.error({ err }, 'failed to start server');
    process.exit(1);
  }
}

void main();