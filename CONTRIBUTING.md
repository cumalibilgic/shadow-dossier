# Contributing

Contributions in English or Turkish are welcome.

## Before you open a pull request

```bash
npm test
npm run build
```

Both also run in CI.

## Ground rules

- Cases are entirely fictional. No real people, companies, products, addresses or logs.
- No feature may locate, identify, scan or research real people, devices or accounts.
- No runnable attack commands.
- No analytics, external requests or remote assets.
- Conditions stay data. Never evaluate code from a case file.
- Simulation logic belongs in `src/engine` and comes with a test.
- Colour is never the only carrier of meaning, and everything works with a keyboard.

## Interface text

Write both languages where the text is used: `t('Report', 'Rapor')`. Case text uses `{ "en": "…", "tr": "…" }`.

## Adding a case

1. Build a draft in the studio, or copy one of the files in `src/data/scenarios/`.
2. Export it and save it there as `004-your-case.json`. The number at the start sets the order.
3. Turn every text into `{ "en": "…", "tr": "…" }`.
4. Run `npm test`. Validation messages name the exact field.

### Main fields

| Field | Notes |
| --- | --- |
| `nodes` | `kind`: `person`, `device`, `app`, `website`, `server`, `cloud` or `thirdparty`. Position: `x` 0–1000, `y` 0–620. |
| `dataTypes` | `glyph`: `circle`, `square`, `diamond`, `triangle`, `bar` or `cross`. |
| `settings` | On/off by default; add `options` for several choices. |
| `edges` | `when` decides whether the path is open. `protection`: `encrypted`, `plain`, `unknown` or `local`. In `carries`, `readable` says whether the receiver can read the data. |
| `events` | In time order. `requires` lists earlier events this one depends on. `set` changes a setting. `traces` records what a node handles (`transient`) or keeps (`persistent`). |
| `evidence` | `stage` controls when a card opens. `event` must point at something that happens in the original timeline. |
| `hypotheses` | `supportedBy` and `contradictedBy` are lists of card combinations. Any one complete combination is enough. Leave both empty for an explanation that cannot be settled. |
| `relations` | Pairs of cards the model links, and why. |
| `outcomes` | Functions people care about, and the events that provide them. |

Conditions can be combined:

```json
{ "all": [
  { "setting": "https", "equals": true },
  { "not": { "setting": "session", "equals": false } }
] }
```

### Checklist for a good case

- One explanation can be proven, at least one refuted, and at least one stays open. The tests expect this of built-in cases.
- No single card settles the case.
- Changing any setting has a visible effect that can be explained.
- Something useful keeps working when the more private option is chosen, if that is true in reality.
- Technical claims have a source in `src/data/sources`. Mark it `read` only if you read the page and used it to check the claim.
