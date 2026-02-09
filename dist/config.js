"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getConfig = getConfig;
require("dotenv/config");
function getConfig() {
    const port = parseInt(process.env.PORT || '3000', 10);
    const appPort = process.env.APP_PORT ? parseInt(process.env.APP_PORT, 10) : undefined;
    return {
        port,
        appPort,
        host: process.env.HOST || '0.0.0.0',
        dbPath: process.env.DB_PATH || './data/rarity.db',
        nftProvider: process.env.NFT_PROVIDER || 'reservoir',
        reservoirApiKey: process.env.RESERVOIR_API_KEY,
        reservoirBaseUrl: process.env.RESERVOIR_BASE_URL || 'https://api.reservoir.tools',
        alchemyApiKey: process.env.ALCHEMY_API_KEY,
        x402Disabled: (process.env.X402_DISABLED || 'false').toLowerCase() === 'true',
        x402Network: process.env.NETWORK || 'eip155:8453',
        x402Asset: process.env.X402_ASSET || '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
        x402PayTo: process.env.WALLET_ADDRESS || '',
        x402AmountAtomic: process.env.X402_AMOUNT_ATOMIC || '250'
    };
}
