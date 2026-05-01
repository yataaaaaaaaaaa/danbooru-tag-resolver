# danbooru-tag-resolver

Serializable TypeScript/React package that converts raw text into deterministic Danbooru tags.

## Conversion function

```ts
import { extractDanbooruTags } from "danbooru-tag-resolver";

const result = extractDanbooruTags(config, "Mira holds a glowing magic circle.", 1234);

console.log(result.tags);
```

## Serialization

```ts
import { DanbooruTagResolver } from "danbooru-tag-resolver";

const resolver = DanbooruTagResolver.create();

resolver
  .addCategory({ id: "items", name: "Items" })
  .addEntry({ id: "magic_circle", name: "Magic Circle" })
  .addPhrase("glowing magic circle")
  .addTagGroup({ id: "default", weight: 100, tags: ["magic_circle", "glowing"] });

const json = resolver.toJSON();
```

## Deserialization

```ts
import { DanbooruTagResolver } from "danbooru-tag-resolver";

const resolver = DanbooruTagResolver.fromJSON(json);
const result = resolver.extractTags("A glowing magic circle appears.", 1234);
```

## Top-level React component

```tsx
import { DanbooruTagResolverEditor } from "danbooru-tag-resolver";
import "danbooru-tag-resolver/style.css";

export function App() {
  const [config, setConfig] = useState({ schemaVersion: 1, categories: [] });

  return (
    <DanbooruTagResolverEditor
      value={config}
      rawText="Mira holds a glowing magic circle."
      seed={1234}
      onChange={setConfig}
    />
  );
}
```
