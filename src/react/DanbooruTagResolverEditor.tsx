import { useMemo, useState } from "react";
import type { JSX } from "react";
import type { DanbooruTagResolverConfig, SerializedTagEntry } from "../model/types";
import { DanbooruTagResolver } from "../core/DanbooruTagResolver";
import { normalizeText } from "../utils/normalize";
import "./style.css";

export interface DanbooruTagResolverEditorProps {
  value: DanbooruTagResolverConfig;
  rawText?: string;
  seed?: number | string;
  onChange?: (nextValue: DanbooruTagResolverConfig) => void;
  readOnly?: boolean;
  className?: string;
}

export function DanbooruTagResolverEditor({
  value,
  rawText = "",
  seed = 0,
  onChange,
  readOnly = false,
  className,
}: DanbooruTagResolverEditorProps): JSX.Element {
  const [search, setSearch] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(
    value.categories[0]?.id ?? null,
  );
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(
    value.categories[0]?.entries[0]?.id ?? null,
  );
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    value.categories[0]?.entries[0]?.variants[0]?.id ?? null,
  );
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newEntryName, setNewEntryName] = useState("");
  const [newPhrase, setNewPhrase] = useState("");
  const [newVariantName, setNewVariantName] = useState("");
  const [newTag, setNewTag] = useState("");

  const resolver = useMemo(() => DanbooruTagResolver.fromJSON(value), [value]);
  const result = useMemo(() => resolver.extractTags(rawText, seed), [rawText, resolver, seed]);
  const json = useMemo(() => resolver.toJSON(), [resolver]);

  const selectedCategory = selectedCategoryId
    ? json.categories.find((category) => category.id === selectedCategoryId)
    : json.categories[0];
  const selectedEntry = selectedCategory?.entries.find((entry) => entry.id === selectedEntryId);
  const selectedVariant = selectedEntry?.variants.find((variant) => variant.id === selectedVariantId);

  const filteredCategories = useMemo(() => {
    const query = normalizeText(search);
    if (!query) {
      return json.categories;
    }

    return json.categories
      .map((category) => ({
        ...category,
        entries: category.entries.filter((entry) => entryMatchesQuery(category.name, entry, query)),
      }))
      .filter(
        (category) =>
          normalizeText(category.name).includes(query) ||
          normalizeText(category.id).includes(query) ||
          category.entries.length > 0,
      );
  }, [json.categories, search]);

  const emit = (update: (next: DanbooruTagResolver) => void): void => {
    if (readOnly || !onChange) {
      return;
    }

    const nextResolver = DanbooruTagResolver.fromJSON(value);
    update(nextResolver);
    onChange(nextResolver.toJSON());
  };

  const addCategory = (): void => {
    const name = newCategoryName.trim();
    if (!name) {
      return;
    }

    emit((nextResolver) => {
      const category = nextResolver.addCategory({ name });
      setSelectedCategoryId(category.getId());
      setSelectedEntryId(null);
      setSelectedVariantId(null);
    });
    setNewCategoryName("");
  };

  const addEntry = (): void => {
    const name = newEntryName.trim();
    if (!name || !selectedCategoryId) {
      return;
    }

    emit((nextResolver) => {
      const category = nextResolver.getCategory(selectedCategoryId);
      if (!category) {
        return;
      }

      const entry = category.addEntry({ name });
      setSelectedEntryId(entry.getId());
      setSelectedVariantId(null);
    });
    setNewEntryName("");
  };

  const addPhrase = (): void => {
    const phrase = newPhrase.trim();
    if (!phrase || !selectedCategoryId || !selectedEntryId) {
      return;
    }

    emit((nextResolver) => {
      nextResolver.getCategory(selectedCategoryId)?.getEntry(selectedEntryId)?.addPhrase(phrase);
    });
    setNewPhrase("");
  };

  const addVariant = (): void => {
    if (!selectedCategoryId || !selectedEntryId) {
      return;
    }

    const name = newVariantName.trim() || "Default";
    emit((nextResolver) => {
      const variant = nextResolver
        .getCategory(selectedCategoryId)
        ?.getEntry(selectedEntryId)
        ?.addVariant({ name, weight: 100, tags: [] });
      setSelectedVariantId(variant?.getId() ?? null);
    });
    setNewVariantName("");
  };

  const addTag = (): void => {
    const tag = newTag.trim();
    if (!tag || !selectedCategoryId || !selectedEntryId || !selectedVariantId) {
      return;
    }

    emit((nextResolver) => {
      nextResolver
        .getCategory(selectedCategoryId)
        ?.getEntry(selectedEntryId)
        ?.getVariant(selectedVariantId)
        ?.addTag(tag);
    });
    setNewTag("");
  };

  return (
    <section className={["dtr-editor", className].filter(Boolean).join(" ")}>
      <header className="dtr-toolbar">
        <div>
          <strong>Danbooru tag resolver</strong>
          <span>{json.categories.length} categories</span>
        </div>
        <input
          aria-label="Search categories, entries, phrases, and tags"
          placeholder="Search categories, entries, phrases, tags..."
          value={search}
          onChange={(event) => setSearch(event.currentTarget.value)}
        />
      </header>

      <div className="dtr-layout">
        <aside className="dtr-panel dtr-tree-panel">
          <div className="dtr-panel-heading">Categories</div>
          {!readOnly && (
            <form
              className="dtr-inline-form"
              onSubmit={(event) => {
                event.preventDefault();
                addCategory();
              }}
            >
              <input
                aria-label="New category name"
                placeholder="New category"
                value={newCategoryName}
                onChange={(event) => setNewCategoryName(event.currentTarget.value)}
              />
              <button type="submit">Add</button>
            </form>
          )}

          <div className="dtr-tree" role="tree">
            {filteredCategories.map((category) => {
              const matchedCount = result.matches.filter(
                (match) => match.categoryId === category.id,
              ).length;

              return (
                <div className="dtr-category-node" key={category.id}>
                  <button
                    className={category.id === selectedCategoryId ? "dtr-node selected" : "dtr-node"}
                    type="button"
                    onClick={() => {
                      setSelectedCategoryId(category.id);
                      setSelectedEntryId(category.entries[0]?.id ?? null);
                      setSelectedVariantId(category.entries[0]?.variants[0]?.id ?? null);
                    }}
                  >
                    <span>{category.name}</span>
                    <small>{matchedCount > 0 ? `${matchedCount} matched` : category.entries.length}</small>
                  </button>

                  <div className="dtr-entry-list">
                    {category.entries.map((entry) => {
                      const isMatched = result.matches.some(
                        (match) => match.entryId === entry.id && match.categoryId === category.id,
                      );

                      return (
                        <button
                          className={[
                            "dtr-node",
                            "entry",
                            entry.id === selectedEntryId && category.id === selectedCategoryId
                              ? "selected"
                              : "",
                            !entry.enabled ? "disabled" : "",
                          ]
                            .filter(Boolean)
                            .join(" ")}
                          key={entry.id}
                          type="button"
                          onClick={() => {
                            setSelectedCategoryId(category.id);
                            setSelectedEntryId(entry.id);
                            setSelectedVariantId(entry.variants[0]?.id ?? null);
                          }}
                        >
                          <span>{entry.name}</span>
                          <small>{isMatched ? "match" : entry.enabled ? "on" : "off"}</small>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        <main className="dtr-panel dtr-edit-panel">
          <div className="dtr-panel-heading">Editor</div>
          {selectedCategory ? (
            <div className="dtr-stack">
              <div className="dtr-card">
                <label>
                  Category name
                  <input
                    value={selectedCategory.name}
                    readOnly={readOnly}
                    onChange={(event) => {
                      const name = event.currentTarget.value;
                      emit((nextResolver) => nextResolver.getCategory(selectedCategory.id)?.setName(name));
                    }}
                  />
                </label>
                <div className="dtr-muted">ID: {selectedCategory.id}</div>
                {!readOnly && (
                  <div className="dtr-row">
                    <input
                      aria-label="New entry name"
                      placeholder="New entry"
                      value={newEntryName}
                      onChange={(event) => setNewEntryName(event.currentTarget.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          addEntry();
                        }
                      }}
                    />
                    <button type="button" onClick={addEntry}>
                      Add entry
                    </button>
                    <button
                      type="button"
                      className="danger"
                      onClick={() => {
                        emit((nextResolver) => nextResolver.deleteCategory(selectedCategory.id));
                        setSelectedCategoryId(json.categories.find((c) => c.id !== selectedCategory.id)?.id ?? null);
                        setSelectedEntryId(null);
                        setSelectedVariantId(null);
                      }}
                    >
                      Delete category
                    </button>
                  </div>
                )}
              </div>

              {selectedEntry ? (
                <div className="dtr-card">
                  <div className="dtr-card-header">
                    <strong>Entry</strong>
                    <label className="dtr-toggle">
                      <input
                        type="checkbox"
                        checked={selectedEntry.enabled}
                        disabled={readOnly}
                        onChange={(event) => {
                          emit((nextResolver) => {
                            const entry = nextResolver
                              .getCategory(selectedCategory.id)
                              ?.getEntry(selectedEntry.id);
                            event.currentTarget.checked ? entry?.enable() : entry?.disable();
                          });
                        }}
                      />
                      Enabled
                    </label>
                  </div>

                  <label>
                    Entry name
                    <input
                      value={selectedEntry.name}
                      readOnly={readOnly}
                      onChange={(event) => {
                        const name = event.currentTarget.value;
                        emit((nextResolver) =>
                          nextResolver
                            .getCategory(selectedCategory.id)
                            ?.getEntry(selectedEntry.id)
                            ?.setName(name),
                        );
                      }}
                    />
                  </label>
                  <div className="dtr-muted">ID: {selectedEntry.id}</div>

                  <section>
                    <h3>Phrases</h3>
                    <div className="dtr-chip-list">
                      {selectedEntry.phrases.map((phrase) => (
                        <span className="dtr-chip" key={phrase}>
                          {phrase}
                          {!readOnly && (
                            <button
                              aria-label={`Remove phrase ${phrase}`}
                              type="button"
                              onClick={() =>
                                emit((nextResolver) =>
                                  nextResolver
                                    .getCategory(selectedCategory.id)
                                    ?.getEntry(selectedEntry.id)
                                    ?.removePhrase(phrase),
                                )
                              }
                            >
                              ×
                            </button>
                          )}
                        </span>
                      ))}
                    </div>
                    {!readOnly && (
                      <div className="dtr-row">
                        <input
                          aria-label="New phrase"
                          placeholder="Add phrase"
                          value={newPhrase}
                          onChange={(event) => setNewPhrase(event.currentTarget.value)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter") {
                              addPhrase();
                            }
                          }}
                        />
                        <button type="button" onClick={addPhrase}>
                          Add phrase
                        </button>
                      </div>
                    )}
                  </section>

                  <section>
                    <h3>Variants</h3>
                    <div className="dtr-variant-tabs">
                      {selectedEntry.variants.map((variant) => (
                        <button
                          className={variant.id === selectedVariantId ? "selected" : ""}
                          key={variant.id}
                          type="button"
                          onClick={() => setSelectedVariantId(variant.id)}
                        >
                          {variant.name || variant.id}
                          <small>{variant.weight}</small>
                        </button>
                      ))}
                    </div>
                    {!readOnly && (
                      <div className="dtr-row">
                        <input
                          aria-label="New variant name"
                          placeholder="New variant"
                          value={newVariantName}
                          onChange={(event) => setNewVariantName(event.currentTarget.value)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter") {
                              addVariant();
                            }
                          }}
                        />
                        <button type="button" onClick={addVariant}>
                          Add variant
                        </button>
                      </div>
                    )}
                  </section>

                  {selectedVariant && (
                    <section className="dtr-nested-card">
                      <label>
                        Variant name
                        <input
                          value={selectedVariant.name ?? ""}
                          readOnly={readOnly}
                          placeholder="Optional"
                          onChange={(event) => {
                            const name = event.currentTarget.value;
                            emit((nextResolver) =>
                              nextResolver
                                .getCategory(selectedCategory.id)
                                ?.getEntry(selectedEntry.id)
                                ?.getVariant(selectedVariant.id)
                                ?.setName(name),
                            );
                          }}
                        />
                      </label>
                      <label>
                        Weight
                        <input
                          type="number"
                          min="0"
                          value={selectedVariant.weight}
                          readOnly={readOnly}
                          onChange={(event) => {
                            const weight = Number(event.currentTarget.value);
                            emit((nextResolver) =>
                              nextResolver
                                .getCategory(selectedCategory.id)
                                ?.getEntry(selectedEntry.id)
                                ?.getVariant(selectedVariant.id)
                                ?.setWeight(weight),
                            );
                          }}
                        />
                      </label>

                      <h3>Tags</h3>
                      <div className="dtr-chip-list">
                        {selectedVariant.tags.map((tag) => (
                          <span className="dtr-chip tag" key={tag}>
                            {tag}
                            {!readOnly && (
                              <button
                                aria-label={`Remove tag ${tag}`}
                                type="button"
                                onClick={() =>
                                  emit((nextResolver) =>
                                    nextResolver
                                      .getCategory(selectedCategory.id)
                                      ?.getEntry(selectedEntry.id)
                                      ?.getVariant(selectedVariant.id)
                                      ?.removeTag(tag),
                                  )
                                }
                              >
                                ×
                              </button>
                            )}
                          </span>
                        ))}
                      </div>
                      {!readOnly && (
                        <div className="dtr-row">
                          <input
                            aria-label="New tag"
                            placeholder="Add tag"
                            value={newTag}
                            onChange={(event) => setNewTag(event.currentTarget.value)}
                            onKeyDown={(event) => {
                              if (event.key === "Enter") {
                                addTag();
                              }
                            }}
                          />
                          <button type="button" onClick={addTag}>
                            Add tag
                          </button>
                          <button
                            type="button"
                            className="danger"
                            onClick={() => {
                              emit((nextResolver) =>
                                nextResolver
                                  .getCategory(selectedCategory.id)
                                  ?.getEntry(selectedEntry.id)
                                  ?.deleteVariant(selectedVariant.id),
                              );
                              setSelectedVariantId(
                                selectedEntry.variants.find((v) => v.id !== selectedVariant.id)?.id ?? null,
                              );
                            }}
                          >
                            Delete variant
                          </button>
                        </div>
                      )}
                    </section>
                  )}

                  {!readOnly && (
                    <button
                      type="button"
                      className="danger"
                      onClick={() => {
                        emit((nextResolver) =>
                          nextResolver
                            .getCategory(selectedCategory.id)
                            ?.deleteEntry(selectedEntry.id),
                        );
                        setSelectedEntryId(
                          selectedCategory.entries.find((entry) => entry.id !== selectedEntry.id)?.id ?? null,
                        );
                        setSelectedVariantId(null);
                      }}
                    >
                      Delete entry
                    </button>
                  )}
                </div>
              ) : (
                <div className="dtr-empty">Select or create an entry.</div>
              )}
            </div>
          ) : (
            <div className="dtr-empty">Create a category to start.</div>
          )}
        </main>

        <aside className="dtr-panel dtr-preview-panel">
          <div className="dtr-panel-heading">Preview</div>
          <section className="dtr-preview-section">
            <h3>Normalized raw text</h3>
            <p>{result.normalizedRawText || "No raw text."}</p>
          </section>

          <section className="dtr-preview-section">
            <h3>Matched entries</h3>
            {result.matches.length === 0 ? (
              <p>No matches.</p>
            ) : (
              <ul className="dtr-match-list">
                {result.matches.map((match) => (
                  <li key={`${match.categoryId}/${match.entryId}`}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategoryId(match.categoryId);
                        setSelectedEntryId(match.entryId);
                        setSelectedVariantId(match.selectedVariantId);
                      }}
                    >
                      <strong>{match.entryName}</strong>
                      <span>{match.categoryName}</span>
                      <small>{match.matchedPhrases.join(", ")}</small>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="dtr-preview-section">
            <h3>Tags</h3>
            <div className="dtr-chip-list">
              {result.tags.length === 0 ? (
                <span className="dtr-muted">No tags.</span>
              ) : (
                result.tags.map((tag) => (
                  <span className="dtr-chip tag" key={tag}>
                    {tag}
                  </span>
                ))
              )}
            </div>
          </section>

          {result.warnings.length > 0 && (
            <section className="dtr-preview-section warnings">
              <h3>Warnings</h3>
              <ul>
                {result.warnings.map((warning) => (
                  <li key={`${warning.code}/${warning.path}/${warning.message}`}>{warning.message}</li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </section>
  );
}

function entryMatchesQuery(categoryName: string, entry: SerializedTagEntry, query: string): boolean {
  return [
    categoryName,
    entry.id,
    entry.name,
    ...entry.phrases,
    ...entry.variants.flatMap((variant) => [variant.id, variant.name ?? "", ...variant.tags]),
  ].some((value) => normalizeText(value).includes(query));
}
