import { getConfig } from '../config';
import { NftProvider } from './provider';
import { ReservoirProvider } from './reservoir';
import { AlchemyProvider } from './alchemy';

export function buildProvider(): NftProvider {
  const config = getConfig();
  if (config.nftProvider === 'alchemy') {
    return new AlchemyProvider(config.alchemyApiKey);
  }

  return new ReservoirProvider(config.reservoirApiKey, config.reservoirBaseUrl);
}
