import { describe, expect, it } from "vitest";
import { DanbooruTagResolver, extractDanbooruTags, normalizeText } from "../src";
import type { DanbooruTagResolverConfig } from "../src";

function fixtureConfig(): DanbooruTagResolverConfig {
  return {
    schemaVersion: 1,
    categories: [
      {
        id: "items",
        name: "Items",
        entries: [
          {
            id: "magic_circle",
            name: "Magic Circle",
            enabled: true,
            phrases: ["glowing magic circle", "spell circle"],
            variants: [
              {
                id: "default",
                name: "Default",
                weight: 100,
                tags: ["magic_circle", "glowing", "spell_circle"],
              },
            ],
          },
        ],
      },
    ],
  };
}

describe("normalization", () => {
  it("lowercases, removes punctuation, collapses whitespace, and trims", () => {
    expect(normalizeText("  Glowing, MAGIC   circle!! ")).toBe("glowing magic circle");
  });
});

describe("DanbooruTagResolver", () => {
  it("extracts tags from normalized phrase matches", () => {
    const result = extractDanbooruTags(
      fixtureConfig(),
      "Mira holds a glowing, MAGIC circle!",
      42,
    );

    expect(result.tags).toEqual(["magic_circle", "glowing", "spell_circle"]);
    expect(result.matches).toHaveLength(1);
    expect(result.matches[0]?.matchedPhrases).toEqual(["glowing magic circle"]);
  });

  it("supports multiple matched entries", () => {
    const resolver = DanbooruTagResolver.fromJSON(fixtureConfig());
    resolver
      .getCategory("items")
      ?.addEntry({
        id: "lantern",
        name: "Lantern",
        phrases: ["brass lantern"],
        variants: [{ id: "default", weight: 100, tags: ["lantern"] }],
      });

    const result = resolver.extractTags("A glowing magic circle sits beside a brass lantern.", 42);

    expect(result.matches.map((match) => match.entryId)).toEqual(["magic_circle", "lantern"]);
    expect(result.tags).toEqual(["magic_circle", "glowing", "spell_circle", "lantern"]);
  });

  it("does not resolve disabled entries", () => {
    const resolver = DanbooruTagResolver.fromJSON(fixtureConfig());
    resolver.getCategory("items")?.getEntry("magic_circle")?.disable();

    const result = resolver.extractTags("A glowing magic circle appears.", 42);

    expect(result.tags).toEqual([]);
    expect(result.matches).toEqual([]);
  });

  it("selects weighted variants deterministically for the same seed", () => {
    const resolver = DanbooruTagResolver.create();
    resolver
      .addCategory({ id: "expression", name: "Expression" })
      .addEntry({ id: "smile", name: "Smile", phrases: ["smile"] })
      .addVariant({ id: "soft", weight: 70, tags: ["gentle_smile"] });
    resolver
      .getCategory("expression")
      ?.getEntry("smile")
      ?.addVariant({ id: "smirk", weight: 30, tags: ["smirk"] });

    const first = resolver.extractTags("She has a smile.", "fixed-seed");
    const second = resolver.extractTags("She has a smile.", "fixed-seed");

    expect(second.tags).toEqual(first.tags);
    expect(second.matches[0]?.selectedVariantId).toBe(first.matches[0]?.selectedVariantId);
  });

  it("serializes and deserializes the object API", () => {
    const resolver = DanbooruTagResolver.create();
    const category = resolver.addCategory({ id: "environment", name: "Environment" });
    const entry = category.addSubCategory({ id: "rainy_alley", name: "Rainy Alley" });
    entry.addPhrase("Rain-soaked alley!!");
    entry.addTagGroup({ id: "default", weight: 100, tags: ["rain", "alley"] });

    const restored = DanbooruTagResolver.fromJSON(resolver.toJSON());
    const result = restored.extractTags("Mira enters a rain soaked alley.", 1);

    expect(result.tags).toEqual(["rain", "alley"]);
  });

  it("deduplicates output tags by default", () => {
    const resolver = DanbooruTagResolver.create();
    resolver
      .addCategory({ id: "a", name: "A" })
      .addEntry({ id: "x", name: "X", phrases: ["x"] })
      .addVariant({ id: "default", weight: 100, tags: ["solo", "solo"] });
    resolver
      .getCategory("a")
      ?.addEntry({ id: "y", name: "Y", phrases: ["y"] })
      .addVariant({ id: "default", weight: 100, tags: ["solo", "1girl"] });

    const result = resolver.extractTags("x y", 1);

    expect(result.tags).toEqual(["solo", "1girl"]);
  });
});
