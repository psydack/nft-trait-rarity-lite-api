import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { RarityDb } from '../src/db';
import { ApiError } from '../src/errors';
import { getRarityBatch, getRarityForToken } from '../src/services/query';
import { rankByScore } from '../src/services/rarity';

let db: RarityDb | null = null;
let dbDir = '';

function makeDb() {
  dbDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rarity-db-'));
  const dbPath = path.join(dbDir, 'rarity.sqlite');
  db = new RarityDb(dbPath);

  const chainId = 1;
  const collection = '0x1111111111111111111111111111111111111111';
  const tokens = [
    {
      tokenId: '1',
      tokenUri: 'ipfs://1',
      source: 'test',
      unrevealed: false,
      dynamic: false,
      traits: [
        { traitType: 'Color', value: 'Red' },
        { traitType: 'Hat', value: 'Cap' }
      ]
    },
    {
      tokenId: '2',
      tokenUri: 'ipfs://2',
      source: 'test',
      unrevealed: true,
      dynamic: false,
      traits: [{ traitType: 'Color', value: 'Blue' }]
    },
    {
      tokenId: '3',
      tokenUri: 'ipfs://3',
      source: 'test',
      unrevealed: false,
      dynamic: false,
      traits: [
        { traitType: 'Color', value: 'Red' },
        { traitType: 'Hat', value: 'Beanie' }
      ]
    }
  ];

  db.saveIndex(chainId, collection, { collectionSize: 3, source: 'test' }, tokens);

  const scored = [
    { tokenId: '1', score: 4.5 },
    { tokenId: '2', score: 3.0 },
    { tokenId: '3', score: 4.5 }
  ];
  const ranked = rankByScore(scored);
  db.saveRanks(chainId, collection, ranked);

  return { chainId, collection };
}

afterEach(() => {
  if (db) {
    db.close();
    db = null;
  }
  if (dbDir && fs.existsSync(dbDir)) {
    fs.rmSync(dbDir, { recursive: true, force: true });
  }
});

describe('query service', () => {
  it('returns partial failures in batch responses', () => {
    const { chainId, collection } = makeDb();
    const result = getRarityBatch(db!, chainId, collection, ['1', '999'], { strict: true });

    expect(result.results).toHaveLength(2);
    expect(result.results[0].tokenId).toBe('1');
    expect(result.results[0].rarityScore).toBeDefined();
    expect(result.results[1]).toEqual({
      tokenId: '999',
      error: { code: 'TOKEN_NOT_FOUND', message: 'Token not found in indexed collection' }
    });
  });

  it('enforces strict behavior for unrevealed metadata', () => {
    const { chainId, collection } = makeDb();

    expect(() => getRarityForToken(db!, chainId, collection, '2', { strict: true })).toThrow(ApiError);

    const result = getRarityForToken(db!, chainId, collection, '2', { strict: false });
    expect(result.flags).toContain('UNREVEALED_METADATA');
    expect(result.rarityRank).toBeDefined();
  });
});