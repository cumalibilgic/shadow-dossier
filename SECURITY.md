# Security

## What this project is

Shadow Dossier is a static, client-side page. It has no server, accounts, cookies, analytics or API calls. It simulates fictional cases and does not audit, scan or test anything real.

## How it protects its users

- The production build carries a Content Security Policy that allows only the site’s own files and blocks network requests from scripts. Inline styles are allowed, because the interface positions elements with them. The policy is a `<meta>` tag, so protections that need an HTTP header, such as `frame-ancestors`, are not available on GitHub Pages.
- Imported case files are read locally, limited in size and depth, checked field by field, and rebuilt from known fields. Nothing in them is executed. The project does not use `eval`, `Function` or `dangerouslySetInnerHTML`.
- Text from users and files is rendered as text. In Markdown reports, characters that could become markup are escaped.
- Links in imported cases must be plain `https://` addresses without embedded user names. External links open only on click and send no referrer.

## What it does not protect against

- Progress and studio drafts are stored unencrypted in this browser’s `localStorage`. Anyone who can use the same browser profile can read them. Do not write real personal information in notes or cases.
- Every site published under the same `github.io` account shares that storage.
- An imported case can still contain misleading text or link to a harmful `https://` site. Import only files you trust.
- The host sees ordinary request data, as with any website.

## Supported versions

Only the current `main` branch and the site published from it receive fixes.

## Reporting a problem

If the repository’s **Security** tab offers **Report a vulnerability**, use it: the report stays private. If it does not, open an issue that says you found a security problem and ask for a private channel, without describing the details. There is no dedicated security e-mail address, and no promised response time.
