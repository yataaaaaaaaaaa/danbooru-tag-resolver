export type ResolverId = string;

export interface DanbooruTagResolverConfig {
  schemaVersion: 1;
  categories: SerializedTagCategory[];
}

export interface SerializedTagCategory {
  id: ResolverId;
  name: string;
  entries: SerializedTagEntry[];
}

export interface SerializedTagEntry {
  id: ResolverId;
  name: string;
  enabled: boolean;
  phrases: string[];
  variants: SerializedTagVariant[];
}

export interface SerializedTagVariant {
  id: ResolverId;
  name?: string;
  weight: number;
  tags: string[];
}

export interface AddCategoryInput {
  id?: ResolverId;
  name: string;
}

export interface AddEntryInput {
  id?: ResolverId;
  name: string;
  enabled?: boolean;
  phrases?: string[];
  variants?: AddVariantInput[];
}

export interface AddVariantInput {
  id?: ResolverId;
  name?: string;
  weight?: number;
  tags?: string[];
}

export interface ExtractTagsOptions {
  /** Keep the first occurrence of each tag and discard subsequent duplicates. Defaults to true. */
  dedupe?: boolean;
}

export interface ExtractTagsResult {
  tags: string[];
  seed: number | string;
  normalizedRawText: string;
  matches: TagEntryMatch[];
  warnings: ResolverWarning[];
}

export interface TagEntryMatch {
  categoryId: ResolverId;
  categoryName: string;
  entryId: ResolverId;
  entryName: string;
  matchedPhrases: string[];
  selectedVariantId: ResolverId | null;
  selectedVariantName: string | null;
  selectedTags: string[];
}

export interface ResolverWarning {
  code:
    | "duplicate_category_id"
    | "duplicate_entry_id"
    | "duplicate_variant_id"
    | "duplicate_phrase"
    | "empty_category_name"
    | "empty_entry_name"
    | "empty_variant"
    | "invalid_weight";
  message: string;
  path: string;
}
