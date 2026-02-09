import { Trait } from '../types';

export type ProviderToken = {
  tokenId: string;
  traits: Trait[];
  tokenUri?: string;
  block?: number;
  unrevealed?: boolean;
  dynamic?: boolean;
};

export interface NftProvider {
  getCollectionTokens(chainId: number, collection: string): AsyncGenerator<ProviderToken>;
  getTokenTraits(chainId: number, collection: string, tokenId: string): Promise<ProviderToken | null>;
}
