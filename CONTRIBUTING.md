# Contributing

Contributions in English or Turkish are welcome.

## Before you open a pull request

```bash
npm run lint
npm test
npm run test:e2e
```

`test:e2e` builds the site and plays it in a real browser. It needs one with `npx playwright install chromium`, or an installed Chrome with the environment variable `PLAYWRIGHT_CHANNEL=chrome`. CI runs the same checks.

Keep pull requests small, and use short commit messages such as `fix(board): keep focus after unlinking`. Report security problems as described in [SECURITY.md](SECURITY.md).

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

The fields, conditions and limits are described in [docs/scenario-format.md](docs/scenario-format.md), the rules of the simulation in [docs/simulation-rules.md](docs/simulation-rules.md), and the code structure in [docs/architecture.md](docs/architecture.md).

### Checklist for a good case

- One explanation can be proven, at least one refuted, and at least one stays open. The tests expect this of built-in cases.
- No single card settles the case.
- Changing any setting has a visible effect that can be explained.
- Something useful keeps working when the more private option is chosen, if that is true in reality.
- Technical claims have a source in `src/data/sources`. Mark it `read` only if you read the page and used it to check the claim.
