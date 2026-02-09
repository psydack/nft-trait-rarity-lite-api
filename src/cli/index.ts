import { getConfig } from '../config';
import { RarityDb } from '../db';
import { buildProvider } from '../providers';
import { buildCollectionIndex } from '../services/indexer';

function readArg(name: string): string | undefined {
  const idx = process.argv.indexOf(`--${name}`);
  if (idx === -1) {
    return undefined;
  }
  return process.argv[idx + 1];
}

function usage() {
  // Keep CLI output terse for CI logs.
  console.error('Usage: npm run index -- --chainId <number> --collection <0x...>');
}

async function main() {
  const chainIdRaw = readArg('chainId');
  const collectionRaw = readArg('collection');

  if (!chainIdRaw || !collectionRaw) {
    usage();
    process.exit(1);
  }

  const chainId = Number(chainIdRaw);
  if (!Number.isInteger(chainId) || chainId <= 0) {
    console.error('Invalid --chainId');
    process.exit(1);
  }

  const collection = collectionRaw.toLowerCase();
  if (!/^0x[a-f0-9]{40}$/.test(collection)) {
    console.error('Invalid --collection address');
    process.exit(1);
  }

  const config = getConfig();
  const db = new RarityDb(config.dbPath);
  const provider = buildProvider();

  try {
    const result = await buildCollectionIndex(db, provider, chainId, collection);
    console.log(JSON.stringify({ ok: true, ...result }, null, 2));
  } catch (error) {
    console.error(JSON.stringify({ ok: false, error: (error as Error).message }, null, 2));
    process.exit(1);
  } finally {
    db.close();
  }
}

void main();