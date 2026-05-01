import type { AddVariantInput, SerializedTagEntry, SerializedTagVariant } from "../model/types";
import { assertUniqueId } from "../utils/array";
import { idFromName, normalizePhrase } from "../utils/normalize";
import { TagVariant } from "./TagVariant";

export class TagEntry {
  constructor(
    private readonly data: SerializedTagEntry,
    private readonly onDelete?: (id: string) => boolean,
  ) {}

  getId(): string {
    return this.data.id;
  }

  getName(): string {
    return this.data.name;
  }

  setName(name: string): this {
    const nextName = name.trim();
    if (!nextName) {
      throw new Error("Entry name cannot be empty.");
    }
    this.data.name = nextName;
    return this;
  }

  enable(): this {
    this.data.enabled = true;
    return this;
  }

  disable(): this {
    this.data.enabled = false;
    return this;
  }

  isEnabled(): boolean {
    return this.data.enabled;
  }

  addPhrase(phrase: string): this {
    const normalizedPhrase = normalizePhrase(phrase);
    if (normalizedPhrase && !this.data.phrases.includes(normalizedPhrase)) {
      this.data.phrases.push(normalizedPhrase);
    }
    return this;
  }

  updatePhrase(currentPhrase: string, nextPhrase: string): this {
    const current = normalizePhrase(currentPhrase);
    const next = normalizePhrase(nextPhrase);
    const index = this.data.phrases.indexOf(current);

    if (index === -1) {
      throw new Error(`Phrase "${currentPhrase}" was not found on entry "${this.data.id}".`);
    }

    if (!next) {
      this.data.phrases.splice(index, 1);
      return this;
    }

    if (this.data.phrases.includes(next) && next !== current) {
      this.data.phrases.splice(index, 1);
      return this;
    }

    this.data.phrases[index] = next;
    return this;
  }

  removePhrase(phrase: string): boolean {
    const normalizedPhrase = normalizePhrase(phrase);
    const initialLength = this.data.phrases.length;
    this.data.phrases = this.data.phrases.filter((candidate) => candidate !== normalizedPhrase);
    return this.data.phrases.length !== initialLength;
  }

  getPhrases(): string[] {
    return [...this.data.phrases];
  }

  listPhrases(): string[] {
    return this.getPhrases();
  }

  addVariant(input: AddVariantInput): TagVariant {
    const id = input.id?.trim() || idFromName(input.name || "variant");
    assertUniqueId(
      this.data.variants.map((variant) => variant.id),
      id,
      "Variant",
    );

    const variant: SerializedTagVariant = {
      id,
      weight: input.weight ?? 100,
      tags: [],
    };

    if (input.name !== undefined && input.name.trim() !== "") {
      variant.name = input.name.trim();
    }

    this.data.variants.push(variant);
    const wrapped = this.getVariant(id);
    if (!wrapped) {
      throw new Error(`Failed to create variant "${id}".`);
    }

    wrapped.setWeight(variant.weight);
    for (const tag of input.tags ?? []) {
      wrapped.addTag(tag);
    }

    return wrapped;
  }

  addTagGroup(input: AddVariantInput): TagVariant {
    return this.addVariant(input);
  }

  getVariant(id: string): TagVariant | undefined {
    const variant = this.data.variants.find((candidate) => candidate.id === id);
    if (!variant) {
      return undefined;
    }

    return new TagVariant(variant, (variantId) => this.deleteVariant(variantId));
  }

  getTagGroup(id: string): TagVariant | undefined {
    return this.getVariant(id);
  }

  listVariants(): TagVariant[] {
    return this.data.variants.map(
      (variant) => new TagVariant(variant, (variantId) => this.deleteVariant(variantId)),
    );
  }

  listTagGroups(): TagVariant[] {
    return this.listVariants();
  }

  deleteVariant(id: string): boolean {
    const initialLength = this.data.variants.length;
    this.data.variants = this.data.variants.filter((variant) => variant.id !== id);
    return this.data.variants.length !== initialLength;
  }

  deleteTagGroup(id: string): boolean {
    return this.deleteVariant(id);
  }

  delete(): boolean {
    return this.onDelete?.(this.data.id) ?? false;
  }

  toJSON(): SerializedTagEntry {
    return {
      id: this.data.id,
      name: this.data.name,
      enabled: this.data.enabled,
      phrases: [...this.data.phrases],
      variants: this.data.variants.map((variant) => ({
        ...(variant.name === undefined ? {} : { name: variant.name }),
        id: variant.id,
        weight: variant.weight,
        tags: [...variant.tags],
      })),
    };
  }
}
