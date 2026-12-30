# Shadow Dossier

**Digital Trace Investigation Lab.** Every digital decision leaves a trace.

**[Open the live site](https://cumalibilgic.github.io/shadow-dossier/)** · [Türkçe README](README.tr.md)

Shadow Dossier turns digital privacy into detective work. You open a fictional case, follow data across a live map, connect evidence to explanations, then go back in time, change one decision and see what would have happened instead.

It runs entirely in the browser: no server, account, API key, database or analytics. The interface is available in English (default) and Turkish.

## Why it exists

Privacy advice often arrives as rules: turn this off, never click that. Rules are hard to apply when the situation changes. This project lets people find out for themselves how data moves, which setting affects what, and what a setting does *not* cover. It also practises a habit worth having: telling "possible" from "proven".

## What you can do

- **Data map.** An SVG map of people, devices, apps, sites, servers, clouds and third parties. The shape of a moving particle says which data it is. Filled means the receiver can read it, hollow means it cannot. Every animation reflects the state of the simulation.
- **Timeline.** Step or play through the events. The map returns to the state of that moment.
- **Alternative decisions.** Change a setting from any point. The original timeline stays untouched, and yours runs beside it.
- **Ripples.** Every consequence, with the chain of reasons that leads back to your decision.
- **Two futures.** Both timelines side by side: missing and new events, closed and open paths, what is stored, what still works.
- **Evidence board.** Connect cards to each other and to explanations. Statuses follow written rules, and some explanations stay open on purpose.
- **Report.** Export your investigation as Markdown or JSON.
- **Concept network.** Eleven ideas, from metadata to IDOR, with fictional examples and sources.
- **Case studio.** Build your own case with forms and a live preview. Import and export JSON.

## The cases

| No. | Case | Question |
| --- | --- | --- |
| 001 | The Invisible Trace | How did a weather app know the region Deniz never shared? |
| 002 | The Shadow of the Message | How can a service that reads nothing know who Ada talks to? |
| 003 | The Cookie Forest | How did a service Ece never opened learn about her visit? |

**Try this in case 001.** Examine the six evidence cards, open the evidence board and connect E1 to "The app used the phone's location". One card is not enough to reject it. Add E4 and it is. Then set "Suggest region from connection" to off and open *Two futures*.

## Getting started

Requires Node.js 22 or later.

```bash
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm test` | All tests, once |
| `npm run test:watch` | Tests while you work |
| `npm run typecheck` | Type check only |
| `npm run build` | Type check and production build into `dist/` |
| `npm run preview` | Serve the production build locally |

## Publishing on GitHub Pages

1. Create a repository named `shadow-dossier` and push the `main` branch.
2. In the repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Push to `main`, or run **Deploy to GitHub Pages** from the Actions tab.

`deploy.yml` tests and builds before publishing. Only its last job has permission to write to Pages. Asset paths are relative, so any repository name works.

## How the simulation works

The engine in `src/engine` is made of pure functions and knows nothing about the interface.

| Module | Responsibility |
| --- | --- |
| `conditions` | Interprets rules such as `{ "setting": "analytics", "equals": true }` |
| `scenarioEngine` | Defaults, connection states, what each node can read |
| `eventEngine` | Plays the events and gives the state at any moment |
| `branchEngine` | Alternative decisions and independent timelines |
| `comparisonEngine` | Differences between timelines and the reasons for them |
| `evidenceEvaluator` | Hypothesis status and the meaning of each link |
| `reportGenerator` | Report data and Markdown |
| `scenarioValidator` | Checks imported and built-in cases |

Rules the engine follows:

- The same case with the same decisions always gives the same result.
- An event happens when its condition holds, its connection is open and every event it requires has happened. Nothing else counts as a cause.
- A decision applies after the chosen moment. Everything up to that moment stays exactly as it was.
- A decision is compared with the original from the moment it takes effect, not with how the story ends. Switching location off from the start of case 001 is a real alternative, even though the original switches it off a minute later.
- A changed setting stays as you chose it. Later events in the original story that set it are superseded in the alternative.
- Transient processing exists only at its own moment. Persistent traces accumulate.
- An explanation is *supported* or *contradicted* only when one complete, predefined combination of cards is connected. If both apply, contradiction wins.
- Conditions are data. The project never uses `eval` or `Function`.

```text
src/
  components/   icons, sources, downloads, error boundary
  data/         scenarios (JSON), concepts, sources, saved progress
  engine/       the simulation, without any interface code
  features/     home, cases, graph, timeline, evidence, comparison,
                reports, network, studio
  styles/
tests/
```

## Adding a case

Build it in the studio, export the JSON and place it in `src/data/scenarios/`. Files in that folder are picked up automatically. See [CONTRIBUTING.md](CONTRIBUTING.md) for the format and the checklist.

## Privacy

- Everything stays in your browser. Progress is kept in `localStorage`; if storage is unavailable the app still works and says so.
- The production build carries a Content Security Policy that blocks connections to other hosts. Fonts are bundled.
- External links open only when you click them, and send no referrer.
- Imported files are read locally, checked against the schema and rebuilt from known fields.
- There is no feature for locating, identifying or researching real people.

## Limits of the model

- All people, companies and events are invented. The cases simplify real systems and are not a security audit of anything.
- Case 001: region estimates from a connection can be wrong or missing in real life. The model always returns the same region.
- Case 002: "end-to-end encrypted" is modelled as "the service cannot read it". Key verification, compromised devices and recipients who forward messages are mentioned but not simulated.
- Case 003: the session cookie is assumed to be `Secure` and limited to the library, and the browser is assumed to send only the referring site, not the page, to other companies. Advertising cookies are explained in the concept network but do not appear in the case.
- There are no privacy scores, because the model offers no scientific basis for one.
- The studio's forms cover the common fields. Combined conditions, multiple-choice settings, stored traces, outcomes and card relations can be edited in the JSON; the forms keep them.

## Sources

Technical statements were checked in December 2026 against:

- EFF Surveillance Self-Defense: [Why Communication Metadata Matters](https://ssd.eff.org/module/why-metadata-matters), [What Should I Know About Encryption?](https://ssd.eff.org/module/what-should-i-know-about-encryption), [Android privacy and security settings](https://ssd.eff.org/module/how-to-get-to-know-android-privacy-and-security-settings)
- Android Developers: [Request location permissions](https://developer.android.com/develop/sensors-and-location/location/permissions)
- MDN: [Using HTTP cookies](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies)
- NIST: [SP 800-207, Zero Trust Architecture](https://csrc.nist.gov/pubs/sp/800/207/final)

Other linked pages, including the OWASP cheat sheets, are further reading: their addresses and titles were confirmed, but their full text was not reviewed. `src/data/sources` records which is which.

[Arka Kapı Dergi](https://arkakapidergi.com/) inspired the choice of topics through its public tables of contents. The PDF issues were not opened, and no text or image from the magazine is used here.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE). Linked third-party material belongs to its owners. The bundled Sofia Sans fonts are licensed under the SIL Open Font License. Their notices, and those of the bundled libraries, ship with every build as [THIRD-PARTY-LICENSES.txt](public/THIRD-PARTY-LICENSES.txt).
