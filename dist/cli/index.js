"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const config_1 = require("../config");
const db_1 = require("../db");
const providers_1 = require("../providers");
const indexer_1 = require("../services/indexer");
function readArg(name) {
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
    const config = (0, config_1.getConfig)();
    const db = new db_1.RarityDb(config.dbPath);
    const provider = (0, providers_1.buildProvider)();
    try {
        const result = await (0, indexer_1.buildCollectionIndex)(db, provider, chainId, collection);
        console.log(JSON.stringify({ ok: true, ...result }, null, 2));
    }
    catch (error) {
        console.error(JSON.stringify({ ok: false, error: error.message }, null, 2));
        process.exit(1);
    }
    finally {
        db.close();
    }
}
void main();
