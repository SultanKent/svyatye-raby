# Святые Рабы

Read `HANDOFF_RU.md` before making changes. This is an existing Russian novel-reading website, exported from its published version 3. Continue the existing application and the user's next requested change.

## Quick start

Node >=22.13.0. Run `npm run install:ci`, then `npm run dev`. Clean clones choose the portable execution profile automatically. Validate meaningful changes with `npx tsc --noEmit` and `npm run build`. This is a Vinext/React/Vite Cloudflare Worker project.

## Preserve

- All 14 novels and all 8 named members, their real assets and translation credits.
- Strict chapter/book/branch verification in `lib/verify-chapter.ts` and the read API.
- The two owner-confirmed translation exceptions described in HANDOFF_RU.md.
- Reading progress, paragraph-anchor restoration, settings, shelf and bookmarks.
- Native `SiteLink` navigation unless a replacement has been verified to preserve the existing behaviour.
- Local font files and OFL licenses.

## Design context

The owner chose a dramatic typographic wall: 216 peripheral fragments, near-black, bone and dried red. Oswald display, Cormorant Garamond italic margins, Golos Text UI, Literata reading prose. Keep Russian typography, responsive layouts and readability central. The reading view stays calm. Main visual files are `Identity.tsx`, `ArchiveCatalog.tsx` and `app/identity.css`.

## Data and publication

There are 10,714 chapter metadata entries and 28 full locally seeded chapters. Other text loads on demand. Do not describe the export as a full offline text archive. Catalog refresh and cross-device account sync are not implemented.

This source archive includes no deployment credentials. Changes to this local copy do not update the current hosted URL. Return the edited source or a patch to the owner for publication through their existing Sites project, or follow their explicit choice of a different host.
