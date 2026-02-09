import { z } from 'zod';

export const optionsSchema = z
  .object({
    method: z.literal('trait_freq_inverse_sum_v1').optional(),
    includeTraitBreakdown: z.boolean().optional(),
    includeTopTraits: z.boolean().optional(),
    strict: z.boolean().optional()
  })
  .optional();

const addressRegex = /^0x[a-fA-F0-9]{40}$/;
const tokenIdRegex = /^\d+$/;

export const rarityRequestSchema = z.object({
  chainId: z.number().int().positive(),
  collection: z.string().regex(addressRegex, 'collection must be a valid 0x address'),
  tokenId: z.string().regex(tokenIdRegex, 'tokenId must be numeric string'),
  options: optionsSchema
});

export const rarityBatchRequestSchema = z.object({
  chainId: z.number().int().positive(),
  collection: z.string().regex(addressRegex, 'collection must be a valid 0x address'),
  tokenIds: z.array(z.string().regex(tokenIdRegex, 'tokenId must be numeric string')).min(1).max(500),
  options: optionsSchema
});
