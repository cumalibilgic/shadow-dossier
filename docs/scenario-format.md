# Case format

A case is one JSON file. [example-case.json](example-case.json) is a small complete one: import it in the studio, or copy it as a starting point. A test checks that it stays valid.

## Main fields

| Field | Notes |
| --- | --- |
| `schemaVersion` | Always `1`. |
| `id`, `number` | The id appears in the address. Letters, digits, `-` and `_`, up to 40. |
| `title`, `description`, `question`, `topic` | Text. |
| `minutes`, `difficulty` | 1–240, and 1, 2 or 3. |
| `nodes` | `kind`: `person`, `device`, `app`, `website`, `server`, `cloud` or `thirdparty`. Position: `x` 0–1000, `y` 0–620. |
| `dataTypes` | `glyph`: `circle`, `square`, `diamond`, `triangle`, `bar` or `cross`. |
| `settings` | On/off by default; add `options` for several choices. |
| `edges` | `when` decides whether the path is open. `protection`: `encrypted`, `plain`, `unknown` or `local`; `protectionRules` change it by condition. In `carries`, `readable` says whether the receiver can read the data. |
| `events` | In time order. `requires` lists earlier events this one depends on. `set` changes a setting. `traces` records what a node handles (`transient`) or keeps (`persistent`). |
| `evidence` | `stage` controls when a card opens. In built-in cases, `event` must point at something that happens in the original timeline. |
| `hypotheses` | `supportedBy` and `contradictedBy` are lists of card combinations. Any one complete combination is enough. Leave both empty for an explanation that cannot be settled. |
| `relations` | Pairs of cards the model links, and why. |
| `outcomes` | Functions people care about, and the events that provide them. |
| `sources` | Ids from `src/data/sources`, or `{ "id", "title", "url" }` with an `https://` address. |

Text is one string, or `{ "en": "…", "tr": "…" }`. Built-in cases need both languages.

## Conditions

`when` and `readable` take a condition. Conditions are data and are never run as code.

```json
{ "all": [
  { "setting": "https", "equals": true },
  { "not": { "setting": "session", "equals": false } }
] }
```

`{ "any": [ … ] }` works the same way.

## Limits and checks

A file may be up to 512 KB, a list up to 60 items, a text up to 2000 characters, and conditions 6 levels deep. The validator also rejects duplicate ids, references to things that do not exist, events out of time order, dependencies on the same or a later event (which rules out circles), settings and values that do not exist, a card that speaks both for and against one explanation, and links that are not plain `https://` addresses. Unknown fields are dropped.

## What the studio form cannot edit

Combined conditions, settings with several choices, `protectionRules`, stored traces, outcomes, relations and sources. The form keeps them as they are. Edit them in an exported file and import it again.
