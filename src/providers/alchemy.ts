import { request } from 'undici';
import { ApiError } from '../errors';
import { NftProvider, ProviderToken } from './provider';

const CHAIN_HOST: Record<number, string> = {
  1: 'eth-mainnet',
  8453: 'base-mainnet',
  84532: 'base-sepolia'
};

export class AlchemyProvider implements NftProvider {
  constructor(private readonly apiKey?: string) {
    if (!apiKey) {
      throw new ApiError('BAD_REQUEST', 400, 'ALCHEMY_API_KEY is required for alchemy provider');
    }
  }

  async *getCollectionTokens(chainId: number, collection: string): AsyncGenerator<ProviderToken> {
    const host = CHAIN_HOST[chainId];
    if (!host) {
      throw new ApiError('BAD_REQUEST', 400, `Unsupported chainId for alchemy: ${chainId}`);
    }

    let pageKey: string | undefined;
    do {
      const params = new URLSearchParams({
        contractAddress: collection,
        withMetadata: 'true'
      });
      if (pageKey) {
        params.set('pageKey', pageKey);
      }

      const url = `https://${host}.g.alchemy.com/nft/v3/${this.apiKey}/getNFTsForCollection?${params.toString()}`;
      const res = await request(url, { method: 'GET' });

      if (res.statusCode === 429) {
        throw new ApiError('RATE_LIMITED', 429, 'Alchemy rate limit reached');
      }
      if (res.statusCode >= 400) {
        throw new ApiError('INTERNAL', 500, `Alchemy returned ${res.statusCode}`);
      }

      const body = (await res.body.json()) as {
        nfts?: Array<{
          tokenId?: string;
          tokenUri?: string;
          raw?: { metadata?: { attributes?: Array<{ trait_type?: string; value?: string }> } };
        }>;
        pageKey?: string;
      };

      for (const nft of body.nfts || []) {
        if (!nft.tokenId) {
          continue;
        }

        const tokenId = nft.tokenId.startsWith('0x') ? BigInt(nft.tokenId).toString() : nft.tokenId;
        const traits = (nft.raw?.metadata?.attributes || [])
          .filter((a) => a.trait_type && a.value !== undefined && a.value !== null)
          .map((a) => ({ traitType: String(a.trait_type), value: String(a.value) }));

        yield {
          tokenId,
          tokenUri: nft.tokenUri,
          traits,
          unrevealed: traits.length === 0 || traits.some((t) => /unrevealed|hidden|placeholder|unknown/i.test(t.value)),
          dynamic: false
        };
      }

      pageKey = body.pageKey;
    } while (pageKey);
  }

  async getTokenTraits(chainId: number, collection: string, tokenId: string): Promise<ProviderToken | null> {
    const host = CHAIN_HOST[chainId];
    if (!host) {
      throw new ApiError('BAD_REQUEST', 400, `Unsupported chainId for alchemy: ${chainId}`);
    }

    const tokenHex = `0x${BigInt(tokenId).toString(16)}`;
    const url = `https://${host}.g.alchemy.com/nft/v3/${this.apiKey}/getNFTMetadata?contractAddress=${collection}&tokenId=${tokenHex}&tokenType=ERC721`;
    const res = await request(url, { method: 'GET' });

    if (res.statusCode === 429) {
      throw new ApiError('RATE_LIMITED', 429, 'Alchemy rate limit reached');
    }
    if (res.statusCode === 404) {
      return null;
    }
    if (res.statusCode >= 400) {
      throw new ApiError('INTERNAL', 500, `Alchemy returned ${res.statusCode}`);
    }

    const body = (await res.body.json()) as {
      tokenUri?: string;
      raw?: { metadata?: { attributes?: Array<{ trait_type?: string; value?: string }> } };
    };

    const traits = (body.raw?.metadata?.attributes || [])
      .filter((a) => a.trait_type && a.value !== undefined && a.value !== null)
      .map((a) => ({ traitType: String(a.trait_type), value: String(a.value) }));

    return {
      tokenId,
      tokenUri: body.tokenUri,
      traits,
      unrevealed: traits.length === 0 || traits.some((t) => /unrevealed|hidden|placeholder|unknown/i.test(t.value)),
      dynamic: false
    };
  }
}
