# Architecture

Shadow Dossier is a static page. There is no server, and the published build cannot open connections to other hosts.

```text
case JSON ──► scenarioValidator ──► Scenario
                                      │
              decision ──► simulate() ┴─► Run ──► stateAt()  ──► map, list, details
                                      │        └► compare()  ──► differences and causes
           linked cards ──► judge() ──┘                      └► report
```

## Layers

| Folder | Holds | May import |
| --- | --- | --- |
| `src/engine` | The simulation. Pure functions, no React, no browser APIs | nothing outside itself |
| `src/data` | Cases, concepts, sources, saved progress | `engine` |
| `src/features` | One folder per screen or panel | `engine`, `data`, `components` |
| `src/components` | Icons, source list, downloads, error boundary | `engine`, `data` |

`AppContext` keeps everything that outlives a screen: language, motion, tips, progress, studio cases and the studio draft. It writes them to `localStorage` under `shadow-dossier:v1`. View state, such as the selected node or the moment on the timeline, lives in `CaseView` and survives moving between the tabs of a case.

## The engine

| Module | Responsibility |
| --- | --- |
| `conditions` | Interprets rules such as `{ "setting": "analytics", "equals": true }` |
| `scenarioEngine` | Default settings, state of a path, what a node could read |
| `eventEngine` | Plays the events, gives the state at any moment, and what a node really handled |
| `branchEngine` | Decisions, and the two independent runs |
| `comparisonEngine` | Differences between runs and the causal chain behind each |
| `evidenceEvaluator` | Status of explanations and the meaning of each link |
| `reportGenerator` | Report data (versioned) and Markdown |
| `scenarioValidator` | Checks imported, saved and built-in cases |

[simulation-rules.md](simulation-rules.md) describes the rules, [scenario-format.md](scenario-format.md) the case files.

## Routes

The address after `#` selects the screen, so the site works from any folder on a static host: `#/`, `#/case/<id>/universe`, `board`, `compare` or `report`, `#/network/<concept>` and `#/studio`. An unknown case shows a message instead of failing.

## Text

Interface text sits where it is used: `t('Report', 'Rapor')`. TypeScript rejects a call without both languages. Case text is `{ "en": "…", "tr": "…" }`, and a test checks every built-in case.

## Tests

- `tests/`: the engine, the validator, saved data, reports, and the interface in a simulated page.
- `e2e/`: the production build in Chromium, Firefox and WebKit. It plays case 001 in both languages, once with the keyboard alone (in WebKit, links get focus directly, because Safari leaves them out of the Tab order by default), checks six screen sizes for sideways scrolling, runs automated accessibility rules, and fails on console errors or requests to other hosts.

## Size

Measured with `npm run build` on 30 December 2026 (Vite 8, Windows 11): 401 kB of JavaScript (128 kB gzipped) and 36 kB of CSS (13 kB gzipped). Browsers download only the font files a language needs; each is 14 to 40 kB.

Loading the studio on demand was measured too. It would move about 8 kB gzipped out of the first load, so it stays in the main file.

Animations run only for paths an event has used. They stop when motion is off, and pause while the map is out of view.
