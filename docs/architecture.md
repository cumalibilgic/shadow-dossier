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
- `e2e/`: the production build in Chromium, Firefox and WebKit. It plays case 001 in both languages, once with the keyboard alone (in WebKit, links get focus directly, because Safari leaves them out of the Tab order by default), checks that data moves only on the connection in use and that the motion switch stops everything, checks six screen sizes for sideways scrolling, runs automated accessibility rules, and fails on console errors or requests to other hosts.

## Size

Measured with `npm run build` on 30 December 2026 (Vite 8, Windows 11): 411 kB of JavaScript (131 kB gzipped) and 45 kB of CSS (15 kB gzipped). Browsers download only the font files a language needs; each is 14 to 40 kB.

Loading the studio on demand was measured too. It would move about 8 kB gzipped out of the first load, so it stays in the main file.

## Motion

The engine decides what happened; drawings only show it. A shape leaves the sender only on the connection the current event used, with the contents it had at that moment, and a ring marks its arrival.

- Durations and easing are CSS custom properties at the top of `main.css`. `src/motion.ts` holds the few values that scripts and drawings share.
- Every transition and animation sits under `[data-motion='on']`. `AppContext` sets that attribute from the motion switch, or from the system preference until the switch is used. Without motion, the same shapes stand still on their paths.
- Movement along paths uses SVG animation, the rest CSS. React does not render per frame.
- The preview on the home screen steps through the real events of a case. It and the timeline wait while the browser tab is hidden, and maps pause while they are out of view.

Measured on 30 December 2026 in Chrome 1440×900 on the development PC, while case 003 played for 8 seconds: a median of 6.9 ms between frames, 95th percentile 7.1 ms, longest 14 ms. With the processor slowed down four times in the developer tools the longest was 35 ms and the rest did not change. This is one machine, not a promise for others.
