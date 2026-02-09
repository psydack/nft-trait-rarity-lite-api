"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const app_1 = require("./app");
async function main() {
    const { app, config } = (0, app_1.buildServer)();
    try {
        await app.listen({ port: config.appPort || config.port, host: config.host });
        app.log.info({ port: config.appPort || config.port, host: config.host }, 'server started');
    }
    catch (err) {
        app.log.error({ err }, 'failed to start server');
        process.exit(1);
    }
}
void main();
