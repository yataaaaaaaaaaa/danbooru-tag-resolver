import type { AddEntryInput, SerializedTagCategory, SerializedTagEntry } from "../model/types";
import { assertUniqueId } from "../utils/array";
import { idFromName, normalizePhrase } from "../utils/normalize";
import { TagEntry } from "./TagEntry";

export class TagCategory {
  constructor(
    private readonly data: SerializedTagCategory,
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
      throw new Error("Category name cannot be empty.");
    }
    this.data.name = nextName;
    return this;
  }

  addEntry(input: AddEntryInput): TagEntry {
    const id = input.id?.trim() || idFromName(input.name);
    assertUniqueId(
      this.data.entries.map((entry) => entry.id),
      id,
      "Entry",
    );

    const entry: SerializedTagEntry = {
      id,
      name: input.name.trim(),
      enabled: input.enabled ?? true,
      phrases: [],
      variants: [],
    };

    if (!entry.name) {
      throw new Error("Entry name cannot be empty.");
    }

    entry.phrases = [...new Set((input.phrases ?? []).map(normalizePhrase).filter(Boolean))];
    this.data.entries.push(entry);

    const wrapped = this.getEntry(id);
    if (!wrapped) {
      throw new Error(`Failed to create entry "${id}".`);
    }

    for (const variant of input.variants ?? []) {
      wrapped.addVariant(variant);
    }

    return wrapped;
  }

  addSubCategory(input: AddEntryInput): TagEntry {
    return this.addEntry(input);
  }

  getEntry(id: string): TagEntry | undefined {
    const entry = this.data.entries.find((candidate) => candidate.id === id);
    if (!entry) {
      return undefined;
    }

    return new TagEntry(entry, (entryId) => this.deleteEntry(entryId));
  }

  getSubCategory(id: string): TagEntry | undefined {
    return this.getEntry(id);
  }

  listEntries(): TagEntry[] {
    return this.data.entries.map(
      (entry) => new TagEntry(entry, (entryId) => this.deleteEntry(entryId)),
    );
  }

  listSubCategories(): TagEntry[] {
    return this.listEntries();
  }

  deleteEntry(id: string): boolean {
    const initialLength = this.data.entries.length;
    this.data.entries = this.data.entries.filter((entry) => entry.id !== id);
    return this.data.entries.length !== initialLength;
  }

  deleteSubCategory(id: string): boolean {
    return this.deleteEntry(id);
  }

  delete(): boolean {
    return this.onDelete?.(this.data.id) ?? false;
  }

  toJSON(): SerializedTagCategory {
    return {
      id: this.data.id,
      name: this.data.name,
      entries: this.data.entries.map((entry) => new TagEntry(entry).toJSON()),
    };
  }
}
