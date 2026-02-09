# nft-trait-rarity-lite-api

Production-ready NFT rarity API for Clawmart with Fastify, SQLite index, and x402-style payment gating.

## Features

- `POST /nft/rarity`
- `POST /nft/rarity/batch`
- Rarity method: `trait_freq_inverse_sum_v1`
- SQLite persisted index + in-memory LRU cache
- x402-compatible 402 flow (disable locally with `X402_DISABLED=true`)
- Deterministic ranking (`rarityScore` desc, tie by numeric `tokenId` asc)

## Install

```bash
npm install
cp .env.example .env
```

## Run

```bash
npm run start
```

## Build

```bash
npm run build
```

## Tests

```bash
npm test
```

## Index a Collection

Only indexed collections are served.

```bash
npm run index -- --chainId 1 --collection 0xbc4ca0eda7647a8ab7c2061c2e118a18a936f13d
```

## API

### POST /nft/rarity

Request:

```json
{
  "chainId": 1,
  "collection": "0xbc4ca0eda7647a8ab7c2061c2e118a18a936f13d",
  "tokenId": "1",
  "options": {
    "method": "trait_freq_inverse_sum_v1",
    "includeTraitBreakdown": true,
    "includeTopTraits": true,
    "strict": true
  }
}
```

### POST /nft/rarity/batch

Request:

```json
{
  "chainId": 1,
  "collection": "0xbc4ca0eda7647a8ab7c2061c2e118a18a936f13d",
  "tokenIds": ["1", "2", "999"],
  "options": {
    "strict": true
  }
}
```

### Example curl

```bash
curl -sS -X POST http://localhost:3000/nft/rarity \
  -H "Content-Type: application/json" \
  -d '{"chainId":1,"collection":"0xbc4ca0eda7647a8ab7c2061c2e118a18a936f13d","tokenId":"1"}'
```

## x402 behavior

If payment header is missing/invalid and `X402_DISABLED=false`:

- Returns `HTTP 402`
- Returns `payment-required` header (base64 JSON)
- Returns JSON body with payment requirements

Sample 402 body:

```json
{
  "x402Version": 2,
  "error": "Payment required",
  "reason": "missing_payment_header",
  "reference": "<request-id>",
  "accepts": [
    {
      "scheme": "exact",
      "network": "eip155:8453",
      "amount": "250",
      "payTo": "0x...",
      "asset": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
      "token": "USDC",
      "maxTimeoutSeconds": 300,
      "extra": {
        "name": "USD Coin",
        "version": "2"
      }
    }
  ]
}
```

## Env

- `X402_DISABLED=true` for local testing
- `RESERVOIR_BASE_URL=https://api.reservoir.tools` for Ethereum default
- For non-Ethereum Reservoir hosts, set `RESERVOIR_BASE_URL` explicitly
- `NETWORK=eip155:8453` for Base mainnet
- `NETWORK=eip155:84532` for Base Sepolia testnet
- `WALLET_ADDRESS` recipient for payments
- `X402_AMOUNT_ATOMIC` in USDC atomic units (6 decimals)

## Docker

```bash
docker build -t nft-trait-rarity-lite-api .
docker run --rm -p 3000:3000 --env-file .env nft-trait-rarity-lite-api
```
