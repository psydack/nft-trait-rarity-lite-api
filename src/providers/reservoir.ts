import { request } from 'undici';
import { NftProvider, ProviderToken } from './provider';
import { ApiError } from '../errors';

export class ReservoirProvider implements NftProvider {
  constructor(
    private readonly apiKey?: string,
    private readonly baseUrl: string = 'https://api.reservoir.tools'
  ) {}

  async *getCollectionTokens(chainId: number, collection: string): AsyncGenerator<ProviderToken> {
    if (chainId !== 1 && !this.baseUrl.includes('base')) {
      throw new ApiError(
        'BAD_REQUEST',
        400,
        `Reservoir base URL "${this.baseUrl}" is configured for Ethereum-like host. For chainId ${chainId}, set RESERVOIR_BASE_URL to a compatible host.`
      );
    }

    let continuation: string | undefined;
    do {
      const params = new URLSearchParams({
        collection,
        limit: '200',
        includeAttributes: 'true'
      });
      if (continuation) {
        params.set('continuation', continuation);
      }

      const url = `${this.baseUrl.replace(/\/$/, '')}/tokens/v7?${params.toString()}`;
      const headers: Record<string, string> = {};
      if (this.apiKey) {
        headers['x-api-key'] = this.apiKey;
      }

      const res = await request(url, { method: 'GET', headers });
      if (res.statusCode === 429) {
        throw new ApiError('RATE_LIMITED', 429, 'Reservoir rate limit reached');
      }
      if (res.statusCode >= 400) {
        throw new ApiError('INTERNAL', 500, `Reservoir returned ${res.statusCode}`);
      }

      const body = (await res.body.json()) as {
        tokens?: Array<{
          token?: {
            tokenId?: string;
            tokenURI?: string;
            attributes?: Array<{ key?: string; value?: string }>;
            isSpam?: boolean;
            collection?: { metadataDisabled?: boolean };
            lastTokenAppraisalValue?: { id?: string };
          };
        }>;
        continuation?: string;
      };

      const tokens = body.tokens || [];
      for (const row of tokens) {
        const token = row.token;
        if (!token?.tokenId) {
          continue;
        }

        const traits = (token.attributes || [])
          .filter((a) => a.key && a.value)
          .map((a) => ({ traitType: String(a.key), value: String(a.value) }));

        const unrevealed = traits.length === 0 || traits.some((t) => /unrevealed|hidden|placeholder|unknown/i.test(t.value));

        yield {
          tokenId: token.tokenId,
          tokenUri: token.tokenURI,
          traits,
          unrevealed,
          dynamic: false
        };
      }

      continuation = body.continuation;
    } while (continuation);
  }

  async getTokenTraits(chainId: number, collection: string, tokenId: string): Promise<ProviderToken | null> {
    if (chainId !== 1 && !this.baseUrl.includes('base')) {
      throw new ApiError(
        'BAD_REQUEST',
        400,
        `Reservoir base URL "${this.baseUrl}" is configured for Ethereum-like host. For chainId ${chainId}, set RESERVOIR_BASE_URL to a compatible host.`
      );
    }

    const headers: Record<string, string> = {};
    if (this.apiKey) {
      headers['x-api-key'] = this.apiKey;
    }

    const url = `${this.baseUrl.replace(/\/$/, '')}/tokens/v7?tokens=${collection}:${tokenId}&includeAttributes=true`;
    const res = await request(url, { method: 'GET', headers });
    if (res.statusCode === 429) {
      throw new ApiError('RATE_LIMITED', 429, 'Reservoir rate limit reached');
    }
    if (res.statusCode >= 400) {
      throw new ApiError('INTERNAL', 500, `Reservoir returned ${res.statusCode}`);
    }

    const body = (await res.body.json()) as {
      tokens?: Array<{
        token?: {
          tokenId?: string;
          tokenURI?: string;
          attributes?: Array<{ key?: string; value?: string }>;
        };
      }>;
    };

    const token = body.tokens?.[0]?.token;
    if (!token?.tokenId) {
      return null;
    }

    const traits = (token.attributes || [])
      .filter((a) => a.key && a.value)
      .map((a) => ({ traitType: String(a.key), value: String(a.value) }));

    return {
      tokenId: token.tokenId,
      tokenUri: token.tokenURI,
      traits,
      unrevealed: traits.length === 0 || traits.some((t) => /unrevealed|hidden|placeholder|unknown/i.test(t.value)),
      dynamic: false
    };
  }
}
