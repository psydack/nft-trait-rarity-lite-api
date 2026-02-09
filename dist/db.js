"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.RarityDb = void 0;
const better_sqlite3_1 = __importDefault(require("better-sqlite3"));
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
class RarityDb {
    db;
    constructor(dbPath) {
        node_fs_1.default.mkdirSync(node_path_1.default.dirname(dbPath), { recursive: true });
        this.db = new better_sqlite3_1.default(dbPath);
        this.db.pragma('journal_mode = WAL');
        this.createSchema();
    }
    createSchema() {
        this.db.exec(`
      CREATE TABLE IF NOT EXISTS indexed_collections (
        chain_id INTEGER NOT NULL,
        collection TEXT NOT NULL,
        collection_size INTEGER NOT NULL,
        source TEXT NOT NULL,
        as_of_block INTEGER,
        computed_at TEXT NOT NULL,
        PRIMARY KEY (chain_id, collection)
      );

      CREATE TABLE IF NOT EXISTS indexed_tokens (
        chain_id INTEGER NOT NULL,
        collection TEXT NOT NULL,
        token_id TEXT NOT NULL,
        token_uri TEXT,
        source TEXT NOT NULL,
        as_of_block INTEGER,
        unrevealed INTEGER NOT NULL DEFAULT 0,
        dynamic INTEGER NOT NULL DEFAULT 0,
        rarity_score REAL,
        rarity_rank INTEGER,
        percentile REAL,
        PRIMARY KEY (chain_id, collection, token_id)
      );

      CREATE TABLE IF NOT EXISTS indexed_traits (
        chain_id INTEGER NOT NULL,
        collection TEXT NOT NULL,
        token_id TEXT NOT NULL,
        trait_type TEXT NOT NULL,
        value TEXT NOT NULL,
        PRIMARY KEY (chain_id, collection, token_id, trait_type, value)
      );

      CREATE TABLE IF NOT EXISTS trait_counts (
        chain_id INTEGER NOT NULL,
        collection TEXT NOT NULL,
        trait_type TEXT NOT NULL,
        value TEXT NOT NULL,
        count INTEGER NOT NULL,
        PRIMARY KEY (chain_id, collection, trait_type, value)
      );
    `);
    }
    clearCollection(chainId, collection) {
        const tx = this.db.transaction(() => {
            this.db.prepare('DELETE FROM indexed_collections WHERE chain_id = ? AND collection = ?').run(chainId, collection);
            this.db.prepare('DELETE FROM indexed_tokens WHERE chain_id = ? AND collection = ?').run(chainId, collection);
            this.db.prepare('DELETE FROM indexed_traits WHERE chain_id = ? AND collection = ?').run(chainId, collection);
            this.db.prepare('DELETE FROM trait_counts WHERE chain_id = ? AND collection = ?').run(chainId, collection);
        });
        tx();
    }
    saveIndex(chainId, collection, stats, tokens) {
        const insertCollection = this.db.prepare('INSERT INTO indexed_collections (chain_id, collection, collection_size, source, as_of_block, computed_at) VALUES (?, ?, ?, ?, ?, ?)');
        const insertToken = this.db.prepare('INSERT INTO indexed_tokens (chain_id, collection, token_id, token_uri, source, as_of_block, unrevealed, dynamic, rarity_score, rarity_rank, percentile) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
        const insertTrait = this.db.prepare('INSERT INTO indexed_traits (chain_id, collection, token_id, trait_type, value) VALUES (?, ?, ?, ?, ?)');
        const insertTraitCount = this.db.prepare('INSERT INTO trait_counts (chain_id, collection, trait_type, value, count) VALUES (?, ?, ?, ?, ?)');
        const tx = this.db.transaction(() => {
            this.clearCollection(chainId, collection);
            insertCollection.run(chainId, collection, stats.collectionSize, stats.source, stats.asOfBlock || null, new Date().toISOString());
            const countMap = new Map();
            for (const token of tokens) {
                insertToken.run(chainId, collection, token.tokenId, token.tokenUri || null, token.source, token.asOfBlock || null, token.unrevealed ? 1 : 0, token.dynamic ? 1 : 0, null, null, null);
                for (const trait of token.traits) {
                    insertTrait.run(chainId, collection, token.tokenId, trait.traitType, trait.value);
                    const key = `${trait.traitType}::${trait.value}`;
                    countMap.set(key, (countMap.get(key) || 0) + 1);
                }
            }
            for (const [key, count] of countMap.entries()) {
                const [traitType, value] = key.split('::');
                insertTraitCount.run(chainId, collection, traitType, value, count);
            }
        });
        tx();
    }
    saveRanks(chainId, collection, rows) {
        const stmt = this.db.prepare('UPDATE indexed_tokens SET rarity_score = ?, rarity_rank = ?, percentile = ? WHERE chain_id = ? AND collection = ? AND token_id = ?');
        const tx = this.db.transaction(() => {
            for (const row of rows) {
                stmt.run(row.score, row.rank, row.percentile, chainId, collection, row.tokenId);
            }
        });
        tx();
    }
    getCollectionStats(chainId, collection) {
        const row = this.db
            .prepare('SELECT collection_size, source, as_of_block, computed_at FROM indexed_collections WHERE chain_id = ? AND collection = ?')
            .get(chainId, collection);
        if (!row) {
            return null;
        }
        return {
            collectionSize: row.collection_size,
            source: row.source,
            asOfBlock: row.as_of_block,
            computedAt: row.computed_at
        };
    }
    getToken(chainId, collection, tokenId) {
        const token = this.db
            .prepare('SELECT token_uri, source, as_of_block, unrevealed, dynamic, rarity_score, rarity_rank, percentile FROM indexed_tokens WHERE chain_id = ? AND collection = ? AND token_id = ?')
            .get(chainId, collection, tokenId);
        if (!token) {
            return null;
        }
        const traits = this.getTokenTraits(chainId, collection, tokenId);
        return {
            tokenId,
            tokenUri: token.token_uri,
            source: token.source,
            asOfBlock: token.as_of_block,
            unrevealed: token.unrevealed === 1,
            dynamic: token.dynamic === 1,
            traits,
            rarityScore: token.rarity_score,
            rarityRank: token.rarity_rank,
            percentile: token.percentile
        };
    }
    getTokenTraits(chainId, collection, tokenId) {
        const rows = this.db
            .prepare('SELECT trait_type, value FROM indexed_traits WHERE chain_id = ? AND collection = ? AND token_id = ?')
            .all(chainId, collection, tokenId);
        return rows.map((row) => ({ traitType: row.trait_type, value: row.value }));
    }
    getTraitCount(chainId, collection, traitType, value) {
        const row = this.db
            .prepare('SELECT count FROM trait_counts WHERE chain_id = ? AND collection = ? AND trait_type = ? AND value = ?')
            .get(chainId, collection, traitType, value);
        return row?.count || 0;
    }
    getAllTokenIds(chainId, collection) {
        const rows = this.db
            .prepare('SELECT token_id FROM indexed_tokens WHERE chain_id = ? AND collection = ?')
            .all(chainId, collection);
        return rows.map((row) => row.token_id);
    }
    close() {
        this.db.close();
    }
}
exports.RarityDb = RarityDb;
