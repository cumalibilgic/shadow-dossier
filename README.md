<img src="public/favicon.svg" alt="" width="64">

# Shadow Dossier

**Digital Trace Investigation Lab.** Every digital decision leaves a trace.

**[Open the live site](https://cumalibilgic.github.io/shadow-dossier/)** · [Türkçe README](README.tr.md)

Shadow Dossier turns digital privacy into detective work. You open a fictional case, follow data across a live map, connect evidence to explanations, then go back in time, change one decision and see what would have happened instead.

It runs entirely in the browser: no server, account, API key, database or analytics. The interface is available in English (default) and Turkish.

![A recording of case 001: data moves on the map, evidence is examined, one decision is changed, an alternative branch appears and both timelines are compared](docs/media/demo.gif)

| | |
| --- | --- |
| ![Home screen with the three cases](docs/media/home.webp) | ![Data map with the weather server selected](docs/media/data-map.webp) |
| ![Evidence board with cards linked to explanations](docs/media/evidence-board.webp) | ![Case studio with a live preview](docs/media/studio.webp) |

<img src="docs/media/phone.webp" alt="Details of a node in a sheet on a phone" width="220">

## Why it exists

Privacy advice often arrives as rules: turn this off, never click that. Rules are hard to apply when the situation changes. This project lets people find out for themselves how data moves, which setting affects what, and what a setting does *not* cover. It also practises a habit worth having: telling "possible" from "proven".

## What you can do

- **Data map.** An SVG map of people, devices, apps, sites, servers, clouds and third parties. The shape of a moving particle says which data it is. Filled means the receiver can read it, hollow means it cannot. Every moving shape is a transfer that really happened in the simulation: it leaves the sender at the moment you are looking at and rings on arrival. A list view says the same in words.
- **Timeline.** Step or play through the events. The map returns to the state of that moment, and marks show where your decision changes an event.
- **Alternative decisions.** Change a setting from any point. The original timeline stays untouched, and yours runs beside it.
- **Ripples.** Every consequence, step by step: your decision, the condition it changed, the events that followed and the result. Pick a step to see it on the map and the timeline.
- **Two futures.** Both timelines side by side: missing and new events, closed and open paths, who can read what, which records stay, what still works.
- **Evidence board.** Connect cards to each other and to explanations. Statuses follow written rules, and some explanations stay open on purpose.
- **Report.** Evidence for and against, what stays uncertain, both timelines and the limits of the model, as Markdown or versioned JSON.
- **Concept network.** Eleven ideas, from metadata to IDOR, with fictional examples and sources.
- **Case studio.** Build your own case with forms and a live preview. Import and export JSON.
- **Motion you control.** A switch at the top stops all movement, and the system setting for reduced motion is respected. Shapes, line patterns and text carry the same information.

A line of tips follows your progress and can be hidden. Progress stays in the browser, and you can clear it at any time.

## The cases

| No. | Case | Question |
| --- | --- | --- |
| 001 | The Invisible Trace | How did a weather app know the region Deniz never shared? |
| 002 | The Shadow of the Message | How can a service that reads nothing know who Ada talks to? |
| 003 | The Cookie Forest | How did a service Ece never opened learn about her visit? |

**Try this in case 001.** Examine the six evidence cards, open the evidence board and connect E1 to "The app used the phone's location". One card is not enough to reject it. Add E4 and it is. Then set "Suggest region from connection" to off and open *Two futures*.

![Two futures of case 001 side by side, with one difference explained](docs/media/two-futures.webp)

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
| `npm run test:e2e` | Build, then play it in a real browser |
| `npm run test:browsers` | The same in Chromium, Firefox and WebKit, the engine behind Safari |
| `npm run lint` | Static checks |
| `npm run typecheck` | Type check only |
| `npm run build` | Type check and production build into `dist/` |
| `npm run check:dist` | Check that the build is complete |
| `npm run preview` | Serve the production build locally |

`test:e2e` needs a browser: run `npx playwright install chromium` once, or set `PLAYWRIGHT_CHANNEL=chrome` to use an installed Chrome. `test:browsers` also needs `npx playwright install firefox webkit`.

## Publishing on GitHub Pages

1. Create a repository named `shadow-dossier` and push the `main` branch.
2. In the repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Push to `main`, or run **Deploy to GitHub Pages** from the Actions tab.

`deploy.yml` tests and builds before publishing. Only its last job has permission to write to Pages. Asset paths are relative, so any repository name works.

## How the simulation works

The engine in `src/engine` is made of pure functions and knows nothing about the interface. In short:

- The same case with the same decisions always gives the same result.
- An event happens when its condition holds, its connection is open and every event it requires has happened. Nothing else counts as a cause.
- A decision applies after the chosen moment, stays in force, and is compared with the original from that moment on. The original never changes.
- An explanation is *supported* or *contradicted* only when one complete, predefined combination of cards is connected.
- Conditions are data. The project never uses `eval` or `Function`.

[Simulation rules](docs/simulation-rules.md) has the full list, [Architecture](docs/architecture.md) the modules, routes, tests and measured size.

## Adding a case

Build it in the studio, export the JSON and place it in `src/data/scenarios/`. Files in that folder are picked up automatically. See [the case format](docs/scenario-format.md), with a complete example, and the checklist in [CONTRIBUTING.md](CONTRIBUTING.md).

## Privacy

- Everything stays in your browser. Progress is kept in `localStorage`; if storage is unavailable the app still works and says so.
- The production build carries a Content Security Policy that blocks connections to other hosts. Fonts are bundled.
- External links open only when you click them, and send no referrer.
- Imported files are read locally, checked against the schema and rebuilt from known fields.
- There is no feature for locating, identifying or researching real people.

[SECURITY.md](SECURITY.md) lists the protections, what they do not cover, and how to report a problem.

## Limits of the model

- All people, companies and events are invented. The cases simplify real systems and are not a security audit of anything.
- Case 001: region estimates from a connection can be wrong or missing in real life. The model always returns the same region.
- Case 002: "end-to-end encrypted" is modelled as "the service cannot read it". Key verification, compromised devices and recipients who forward messages are mentioned but not simulated.
- Case 003: the session cookie is assumed to be `Secure` and limited to the library, and the browser is assumed to send only the referring site, not the page, to other companies. Advertising cookies are explained in the concept network but do not appear in the case.
- There are no privacy scores, because the model offers no scientific basis for one.
- Settings are read when an event happens, and only dependencies written into a case count as causes. [All rules](docs/simulation-rules.md).
- Accessibility is checked with automated rules, by keyboard and at six screen sizes, in Chromium, Firefox and WebKit. Safari itself and physical phones have not been tried. It has not been tested with a screen reader or by people who rely on one.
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
