export type Trait = {
  traitType: string;
  value: string;
};

export type IndexedToken = {
  tokenId: string;
  tokenUri?: string;
  asOfBlock?: number;
  traits: Trait[];
  source: string;
  unrevealed: boolean;
  dynamic: boolean;
};

export type TraitBreakdownItem = {
  traitType: string;
  value: string;
  count: number;
  frequency: number;
  scoreContribution: number;
};

export type RarityMethod = {
  id: 'trait_freq_inverse_sum_v1';
  description: string;
};

export type RarityResult = {
  chainId: number;
  collection: string;
  tokenId: string;
  method: RarityMethod;
  collectionSize: number;
  computedAt: string;
  metadata: {
    source: string;
    asOfBlock?: number;
    tokenUri?: string;
  };
  rarityScore: number;
  rarityRank: number;
  percentile: number;
  traitBreakdown?: TraitBreakdownItem[];
  topTraits?: TraitBreakdownItem[];
  flags: string[];
};

export type BatchResultItem = {
  tokenId: string;
  rarityRank?: number;
  percentile?: number;
  rarityScore?: number;
  error?: {
    code: string;
    message: string;
  };
};

export type BatchResult = {
  chainId: number;
  collection: string;
  results: BatchResultItem[];
};

export type IndexStats = {
  collectionSize: number;
  source: string;
  asOfBlock?: number;
  computedAt?: string;
};
