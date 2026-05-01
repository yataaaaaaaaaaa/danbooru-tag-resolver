import type { SerializedTagVariant } from "../model/types";
import { normalizeTag } from "../utils/normalize";

export class TagVariant {
  constructor(
    private readonly data: SerializedTagVariant,
    private readonly onDelete?: (id: string) => boolean,
  ) {}

  getId(): string {
    return this.data.id;
  }

  getName(): string | undefined {
    return this.data.name;
  }

  setName(name: string | undefined): this {
    if (name === undefined || name.trim() === "") {
      delete this.data.name;
      return this;
    }

    this.data.name = name.trim();
    return this;
  }

  getWeight(): number {
    return this.data.weight;
  }

  setWeight(weight: number): this {
    if (!Number.isFinite(weight) || weight < 0) {
      throw new Error("Variant weight must be a finite number greater than or equal to 0.");
    }

    this.data.weight = weight;
    return this;
  }

  addTag(tag: string): this {
    const normalizedTag = normalizeTag(tag);
    if (normalizedTag && !this.data.tags.includes(normalizedTag)) {
      this.data.tags.push(normalizedTag);
    }
    return this;
  }

  getTags(): string[] {
    return [...this.data.tags];
  }

  listTags(): string[] {
    return this.getTags();
  }

  setTags(tags: string[]): this {
    this.data.tags = [];
    for (const tag of tags) {
      this.addTag(tag);
    }
    return this;
  }

  removeTag(tag: string): boolean {
    const normalizedTag = normalizeTag(tag);
    const initialLength = this.data.tags.length;
    this.data.tags = this.data.tags.filter((candidate) => candidate !== normalizedTag);
    return this.data.tags.length !== initialLength;
  }

  delete(): boolean {
    return this.onDelete?.(this.data.id) ?? false;
  }

  toJSON(): SerializedTagVariant {
    const base: SerializedTagVariant = {
      id: this.data.id,
      weight: this.data.weight,
      tags: [...this.data.tags],
    };

    if (this.data.name !== undefined) {
      base.name = this.data.name;
    }

    return base;
  }
}
