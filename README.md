# WAX Weekly — v3

WAX is moving from genre-based daily rotations to a personal music discovery workflow: one weekly playlist of 50 songs, with ten discoveries from each of five profiles.

The [redesign plan](docs/WAX_REDESIGN_PLAN.md) describes the proposed work. Start with reference-song analysis and discovery, produce the first verified playlist, then redesign the website. The plan's mockup image references are placeholders; those image files were not supplied.

## Local app

The local React and Express app will be the place to evaluate weekly playlists with two optional answers per song:

- Did I like it?
- Was it new to me?

Weekly pressing imports, feedback storage, and the evaluation controls are planned. A fresh checkout currently shows an empty weekly review screen. Existing playlist, sequencing, and Spotify modules remain available for reuse; they still implement the v2 daily-playlist workflow and do not generate v3 discoveries.

```bash
npm ci
npm run dev
```

Use the local URL printed by the server. Spotify credentials are only needed when using Spotify functionality; use `.env.example` as a reference and keep credentials in an ignored `.env` file.

## Website

`wax_weekly/` preserves the existing static website, styles, artwork, and published track data as the starting point for the redesign. Its current content represents v2. The old user-specific website release scripts have been removed. The v3 publisher and weekly archive will be built alongside the discovery pipeline.

To preview the preserved website separately:

```bash
python3 -m http.server 8080 --directory wax_weekly
```

## Repository

- `client/` — local app and reusable interface components.
- `server/` — local API, sequencing, and Spotify publishing modules.
- `script/` — application build and Spotify authorization tools.
- `data/` — existing music-library records and harmonic mixing reference, retained for possible reuse and familiarity checks.
- `docs/` — the v3 redesign plan.
- `wax_weekly/` — the preserved public website.

Old tracked user profiles, exports, supervised orders, v2 documents, experiment reports, screenshots, Python tools, and unused interface components have been removed from v3. The previous implementation remains on `v2` and in Git history. Ignored local databases, snapshots, credentials, and backups are preserved; `users/` is now ignored in full.

## Validation

```bash
npm run check
npm test
npm run build
```

The retained tests cover the existing sequencing and publishing modules. They use temporary fixtures rather than personal user files. Some API tests start a local HTTP server.
