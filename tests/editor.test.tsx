import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DanbooruTagResolverEditor } from "../src";
import type { DanbooruTagResolverConfig } from "../src";

const config: DanbooruTagResolverConfig = {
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
          phrases: ["glowing magic circle"],
          variants: [
            {
              id: "default",
              name: "Default",
              weight: 100,
              tags: ["magic_circle", "glowing"],
            },
          ],
        },
      ],
    },
  ],
};

describe("DanbooruTagResolverEditor", () => {
  it("renders matched tags in the preview", () => {
    render(
      <DanbooruTagResolverEditor
        value={config}
        rawText="A glowing magic circle appears."
        seed={1234}
        readOnly
      />,
    );

    expect(screen.getByText("Danbooru tag resolver")).toBeInTheDocument();
    expect(screen.getAllByText("magic_circle").length).toBeGreaterThan(0);
    expect(screen.getAllByText("glowing").length).toBeGreaterThan(0);
  });
});
