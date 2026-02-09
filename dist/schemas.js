"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.rarityBatchRequestSchema = exports.rarityRequestSchema = exports.optionsSchema = void 0;
const zod_1 = require("zod");
exports.optionsSchema = zod_1.z
    .object({
    method: zod_1.z.literal('trait_freq_inverse_sum_v1').optional(),
    includeTraitBreakdown: zod_1.z.boolean().optional(),
    includeTopTraits: zod_1.z.boolean().optional(),
    strict: zod_1.z.boolean().optional()
})
    .optional();
const addressRegex = /^0x[a-fA-F0-9]{40}$/;
const tokenIdRegex = /^\d+$/;
exports.rarityRequestSchema = zod_1.z.object({
    chainId: zod_1.z.number().int().positive(),
    collection: zod_1.z.string().regex(addressRegex, 'collection must be a valid 0x address'),
    tokenId: zod_1.z.string().regex(tokenIdRegex, 'tokenId must be numeric string'),
    options: exports.optionsSchema
});
exports.rarityBatchRequestSchema = zod_1.z.object({
    chainId: zod_1.z.number().int().positive(),
    collection: zod_1.z.string().regex(addressRegex, 'collection must be a valid 0x address'),
    tokenIds: zod_1.z.array(zod_1.z.string().regex(tokenIdRegex, 'tokenId must be numeric string')).min(1).max(500),
    options: exports.optionsSchema
});
