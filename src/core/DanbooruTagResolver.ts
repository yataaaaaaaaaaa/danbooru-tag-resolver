import type {
  AddCategoryInput,
  DanbooruTagResolverConfig,
  ExtractTagsOptions,
  ExtractTagsResult,
  ResolverWarning,
  SerializedTagCategory,
  SerializedTagEntry,
  SerializedTagVariant,
} from "../model/types";
import { uniqueStable } from "../utils/array";
import { idFromName, normalizePhrase, normalizeTag, normalizeText } from "../utils/normalize";
import { seededFloat } from "../utils/rng";
import { TagCategory } from "./TagCategory";

export class DanbooruTagResolver {
  private constructor(private readonly config: DanbooruTagResolverConfig) {}

  static create(config?: Partial<DanbooruTagResolverConfig>): DanbooruTagResolver {
    return DanbooruTagResolver.fromJSON({
      schemaVersion: 1,
      categories: config?.categories ?? [],
    });
  }

  static fromJSON(json: unknown): DanbooruTagResolver {
    return new DanbooruTagResolver(normalizeConfig(json));
  }

  addCategory(input: AddCategoryInput): TagCategory {
    const id = input.id?.trim() || idFromName(input.name);
    if (this.config.categories.some((category) => category.id === id)) {
      throw new Error(`Category with id "${id}" already exists.`);
    }

    const name = input.name.trim();
    if (!name) {
      throw new Error("Category name cannot be empty.");
    }

    this.config.categories.push({ id, name, entries: [] });
    const category = this.getCategory(id);
    if (!category) {
      throw new Error(`Failed to create category "${id}".`);
    }
    return category;
  }

  getCategory(id: string): TagCategory | undefined {
    const category = this.config.categories.find((candidate) => candidate.id === id);
    if (!category) {
      return undefined;
    }

    return new TagCategory(category, (categoryId) => this.deleteCategory(categoryId));
  }

  listCategories(): TagCategory[] {
    return this.config.categories.map(
      (category) => new TagCategory(category, (categoryId) => this.deleteCategory(categoryId)),
    );
  }

  deleteCategory(id: string): boolean {
    const initialLength = this.config.categories.length;
    this.config.categories = this.config.categories.filter((category) => category.id !== id);
    return this.config.categories.length !== initialLength;
  }

  extractTags(rawText: string, seed: number | string, options: ExtractTagsOptions = {}): ExtractTagsResult {
    const normalizedRawText = normalizeText(rawText);
    const allTags: string[] = [];
    const matches: ExtractTagsResult["matches"] = [];
    const warnings = this.validate();

    for (const category of this.config.categories) {
      for (const entry of category.entries) {
        if (!entry.enabled) {
          continue;
        }

        const matchedPhrases = entry.phrases.filter((phrase) => phraseMatches(normalizedRawText, phrase));
        if (matchedPhrases.length === 0) {
          continue;
        }

        const selectedVariant = selectWeightedVariant({
          variants: entry.variants,
          seed,
          salt: `${normalizedRawText}|${category.id}|${entry.id}`,
        });
        const selectedTags = selectedVariant?.tags ?? [];

        allTags.push(...selectedTags);
        matches.push({
          categoryId: category.id,
          categoryName: category.name,
          entryId: entry.id,
          entryName: entry.name,
          matchedPhrases,
          selectedVariantId: selectedVariant?.id ?? null,
          selectedVariantName: selectedVariant?.name ?? null,
          selectedTags: [...selectedTags],
        });
      }
    }

    return {
      tags: options.dedupe === false ? allTags : uniqueStable(allTags),
      seed,
      normalizedRawText,
      matches,
      warnings,
    };
  }

  validate(): ResolverWarning[] {
    const warnings: ResolverWarning[] = [];
    const categoryIds = new Set<string>();
    const phraseOwners = new Map<string, string>();

    for (const category of this.config.categories) {
      const categoryPath = `categories.${category.id}`;

      if (!category.name.trim()) {
        warnings.push({
          code: "empty_category_name",
          message: `Category "${category.id}" has an empty name.`,
          path: categoryPath,
        });
      }

      if (categoryIds.has(category.id)) {
        warnings.push({
          code: "duplicate_category_id",
          message: `Duplicate category id "${category.id}".`,
          path: categoryPath,
        });
      }
      categoryIds.add(category.id);

      const entryIds = new Set<string>();
      for (const entry of category.entries) {
        const entryPath = `${categoryPath}.entries.${entry.id}`;

        if (!entry.name.trim()) {
          warnings.push({
            code: "empty_entry_name",
            message: `Entry "${entry.id}" has an empty name.`,
            path: entryPath,
          });
        }

        if (entryIds.has(entry.id)) {
          warnings.push({
            code: "duplicate_entry_id",
            message: `Duplicate entry id "${entry.id}" in category "${category.id}".`,
            path: entryPath,
          });
        }
        entryIds.add(entry.id);

        for (const phrase of entry.phrases) {
          const owner = phraseOwners.get(phrase);
          const nextOwner = `${category.id}/${entry.id}`;
          if (owner && owner !== nextOwner) {
            warnings.push({
              code: "duplicate_phrase",
              message: `Phrase "${phrase}" is used by both "${owner}" and "${nextOwner}".`,
              path: `${entryPath}.phrases`,
            });
          }
          phraseOwners.set(phrase, nextOwner);
        }

        const variantIds = new Set<string>();
        for (const variant of entry.variants) {
          const variantPath = `${entryPath}.variants.${variant.id}`;
          if (variantIds.has(variant.id)) {
            warnings.push({
              code: "duplicate_variant_id",
              message: `Duplicate variant id "${variant.id}" in entry "${entry.id}".`,
              path: variantPath,
            });
          }
          variantIds.add(variant.id);

          if (!Number.isFinite(variant.weight) || variant.weight < 0) {
            warnings.push({
              code: "invalid_weight",
              message: `Variant "${variant.id}" has an invalid weight.`,
              path: `${variantPath}.weight`,
            });
          }

          if (variant.tags.length === 0) {
            warnings.push({
              code: "empty_variant",
              message: `Variant "${variant.id}" does not contain tags.`,
              path: `${variantPath}.tags`,
            });
          }
        }
      }
    }

    return warnings;
  }

  toJSON(): DanbooruTagResolverConfig {
    return cloneConfig(this.config);
  }
}

export function extractDanbooruTags(
  config: DanbooruTagResolverConfig,
  rawText: string,
  seed: number | string,
  options?: ExtractTagsOptions,
): ExtractTagsResult {
  return DanbooruTagResolver.fromJSON(config).extractTags(rawText, seed, options);
}

function phraseMatches(normalizedRawText: string, normalizedPhrase: string): boolean {
  if (!normalizedRawText || !normalizedPhrase) {
    return false;
  }

  return ` ${normalizedRawText} `.includes(` ${normalizedPhrase} `);
}

function selectWeightedVariant(input: {
  variants: SerializedTagVariant[];
  seed: number | string;
  salt: string;
}): SerializedTagVariant | null {
  const candidates = input.variants.filter((variant) => Number.isFinite(variant.weight) && variant.weight > 0);
  const totalWeight = candidates.reduce((sum, variant) => sum + variant.weight, 0);

  if (totalWeight <= 0) {
    return null;
  }

  const roll = seededFloat(input.seed, input.salt) * totalWeight;
  let cursor = 0;

  for (const candidate of candidates) {
    cursor += candidate.weight;
    if (roll < cursor) {
      return candidate;
    }
  }

  return candidates[candidates.length - 1] ?? null;
}

function normalizeConfig(json: unknown): DanbooruTagResolverConfig {
  if (!isRecord(json)) {
    throw new Error("Resolver config must be an object.");
  }

  const schemaVersion = json.schemaVersion;
  if (schemaVersion !== 1) {
    throw new Error("Unsupported resolver config schemaVersion. Expected 1.");
  }

  const categoriesValue = json.categories;
  if (!Array.isArray(categoriesValue)) {
    throw new Error("Resolver config categories must be an array.");
  }

  return {
    schemaVersion: 1,
    categories: categoriesValue.map(normalizeCategory),
  };
}

function normalizeCategory(value: unknown): SerializedTagCategory {
  if (!isRecord(value)) {
    throw new Error("Category must be an object.");
  }

  const name = readString(value.name, "Category name").trim();
  const id = readOptionalString(value.id)?.trim() || idFromName(name);
  const entriesValue = value.entries;

  if (!Array.isArray(entriesValue)) {
    throw new Error(`Category "${id}" entries must be an array.`);
  }

  return {
    id,
    name,
    entries: entriesValue.map(normalizeEntry),
  };
}

function normalizeEntry(value: unknown): SerializedTagEntry {
  if (!isRecord(value)) {
    throw new Error("Entry must be an object.");
  }

  const name = readString(value.name, "Entry name").trim();
  const id = readOptionalString(value.id)?.trim() || idFromName(name);
  const enabled = typeof value.enabled === "boolean" ? value.enabled : true;
  const phrasesValue = value.phrases;
  const variantsValue = value.variants;

  if (!Array.isArray(phrasesValue)) {
    throw new Error(`Entry "${id}" phrases must be an array.`);
  }

  if (!Array.isArray(variantsValue)) {
    throw new Error(`Entry "${id}" variants must be an array.`);
  }

  return {
    id,
    name,
    enabled,
    phrases: uniqueStable(phrasesValue.map((phrase) => normalizePhrase(String(phrase))).filter(Boolean)),
    variants: variantsValue.map(normalizeVariant),
  };
}

function normalizeVariant(value: unknown): SerializedTagVariant {
  if (!isRecord(value)) {
    throw new Error("Variant must be an object.");
  }

  const explicitName = readOptionalString(value.name)?.trim();
  const id = readOptionalString(value.id)?.trim() || idFromName(explicitName || "variant");
  const rawWeight = typeof value.weight === "number" ? value.weight : 100;
  const tagsValue = value.tags;

  if (!Array.isArray(tagsValue)) {
    throw new Error(`Variant "${id}" tags must be an array.`);
  }

  const variant: SerializedTagVariant = {
    id,
    weight: Number.isFinite(rawWeight) && rawWeight >= 0 ? rawWeight : 0,
    tags: uniqueStable(tagsValue.map((tag) => normalizeTag(String(tag))).filter(Boolean)),
  };

  if (explicitName) {
    variant.name = explicitName;
  }

  return variant;
}

function cloneConfig(config: DanbooruTagResolverConfig): DanbooruTagResolverConfig {
  return {
    schemaVersion: 1,
    categories: config.categories.map((category) => ({
      id: category.id,
      name: category.name,
      entries: category.entries.map((entry) => ({
        id: entry.id,
        name: entry.name,
        enabled: entry.enabled,
        phrases: [...entry.phrases],
        variants: entry.variants.map((variant) => {
          const nextVariant: SerializedTagVariant = {
            id: variant.id,
            weight: variant.weight,
            tags: [...variant.tags],
          };
          if (variant.name !== undefined) {
            nextVariant.name = variant.name;
          }
          return nextVariant;
        }),
      })),
    })),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readString(value: unknown, label: string): string {
  if (typeof value !== "string") {
    throw new Error(`${label} must be a string.`);
  }

  return value;
}

function readOptionalString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}
