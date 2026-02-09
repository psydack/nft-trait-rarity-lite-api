import 'dotenv/config';

export type AppConfig = {
  port: number;
  appPort?: number;
  host: string;
  dbPath: string;
  nftProvider: 'reservoir' | 'alchemy';
  reservoirApiKey?: string;
  reservoirBaseUrl: string;
  alchemyApiKey?: string;
  x402Disabled: boolean;
  x402Network: string;
  x402Asset: string;
  x402PayTo: string;
  x402AmountAtomic: string;
};

export function getConfig(): AppConfig {
  const port = parseInt(process.env.PORT || '3000', 10);
  const appPort = process.env.APP_PORT ? parseInt(process.env.APP_PORT, 10) : undefined;

  return {
    port,
    appPort,
    host: process.env.HOST || '0.0.0.0',
    dbPath: process.env.DB_PATH || './data/rarity.db',
    nftProvider: (process.env.NFT_PROVIDER as 'reservoir' | 'alchemy') || 'reservoir',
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
