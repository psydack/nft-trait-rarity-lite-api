---
name: nft-trait-rarity-lite-api
provider: psydack
version: 1.0.0
generated: 2026-02-09T00:00:00.000Z
source: https://www.clawmart.xyz
endpoints: 2
---

# NFT Trait Rarity Lite API

Provider: **psydack** | Network: **base** | Protocol: **x402**

Skill URL: `https://www.clawmart.xyz/api/skills/nft-trait-rarity-lite-api/SKILL.md`

## x402 Payment Flow

All endpoints require payment when `X402_DISABLED=false`. Flow: request -> `402` -> sign payment -> retry with `X-PAYMENT`.

## Endpoints

### POST /nft/rarity

Compute rarity score, rank, percentile and trait breakdown for one token in an indexed collection.

Request:

```json
{
  "chainId": 1,
  "collection": "0xbc4ca0eda7647a8ab7c2061c2e118a18a936f13d",
  "tokenId": "1",
  "options": {
    "strict": true,
    "includeTraitBreakdown": true,
    "includeTopTraits": true
  }
}
```

### POST /nft/rarity/batch

Compute rarity for multiple tokenIds with partial-failure reporting.

Request:

```json
{
  "chainId": 1,
  "collection": "0xbc4ca0eda7647a8ab7c2061c2e118a18a936f13d",
  "tokenIds": ["1", "2", "999"],
  "options": { "strict": true }
}
```

## Notes

- Only indexed collections are served.
- Use `npm run index -- --chainId <id> --collection <0x...>` before querying.
- Error codes: `BAD_REQUEST`, `TOKEN_NOT_FOUND`, `COLLECTION_NOT_INDEXED`, `UNREVEALED_OR_DYNAMIC`, `RATE_LIMITED`, `INTERNAL`.