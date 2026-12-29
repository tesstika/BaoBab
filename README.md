# BaoBab — «Вырасти растение»

**English** · [Русский](README.ru.md)

A Russian-language botany lab where students grow a tree, study its anatomy and respond to environmental threats while teachers follow each experiment.

![React 19](https://img.shields.io/badge/React_19-205742?style=flat-square)
![TypeScript](https://img.shields.io/badge/TypeScript-205742?style=flat-square)
![Vite](https://img.shields.io/badge/Vite-205742?style=flat-square)
![Canvas 2D](https://img.shields.io/badge/Canvas_2D-905623?style=flat-square)
![D3-geo](https://img.shields.io/badge/D3--geo-905623?style=flat-square)
![Node.js](https://img.shields.io/badge/Node.js-344740?style=flat-square)
![SQLite / PostgreSQL](https://img.shields.io/badge/SQLite_%2F_PostgreSQL-344740?style=flat-square)
![Vitest](https://img.shields.io/badge/Vitest-526952?style=flat-square)
![Playwright](https://img.shields.io/badge/Playwright-526952?style=flat-square)

<img src="docs/media/hero-orbit-themes.webp" width="100%" alt="A rotating spruce dissolves into a seed and grows again as the landing page switches from dark to light and reveals four species.">

The opening spruce is a **3,800-particle** sculpture. Each particle has a destination in all six stages, so you can rotate the tree or change stages mid-morph. [Canvas renderer](src/components/orbit.ts) · [Run locally](#quick-start) · [Benchmarks](#engineering-benchmarks)

## Inside the lab

### Choose a habitat

- Explore the native ranges of spruce, baobab, coast redwood and coffee. D3-geo draws the map from bundled data and zooms **2.4×** into the baobab and redwood ranges.
- Tilt the plant card and preview each growth stage. For a nursery-grown baobab, switching from sand to hydroponics cuts the response window from **99 to 76.5 seconds** and increases the health penalty from 8 to 12 points.
- [Substrate masks](src/content/soilMasks.ts) keep the watercolor roots visible beneath the waterline of a hydroponic tank or among grains of mineral perlite.

<img src="docs/media/catalog-map-substrates.webp" width="100%" alt="The map moves from California to Africa. A baobab grows in a tilting display case, then its root block changes from sand to a hydroponic tank and perlite.">

### Inspect a growing specimen

- Compare **18 botanical plates** across four species. The renderer aligns each root collar and animates the crown independently, so hail bends the spruce while the soil stays still.
- Open the Botanical Inspector, focus on a shoot at **2.6×** and sweep the **2.5×** loupe across individual needles. A timed threat keeps running while you revisit earlier stages.

<img src="docs/media/watch-growth-inspector.webp" width="100%" alt="A spruce germinates and grows through four stages. Hail hits the sapling before the inspector magnifies a side shoot and its needles.">

### Solve a lesson and follow the class

- Five activities cover quizzes, matching, grouping, sequencing and crosswords. Typing an answer updates intersecting cells, and students can replay completed tasks without earning a second reward.
- In Teacher Studio, switch between **БИО-101** and **БИО-102**, inspect a student's progress, edit a species and attach materials to a specific growth stage.
- In server mode, [server-sent events](src/services/storage/teacherUpdates.ts) tell the studio when to refresh. Student records travel through a separate authenticated request.

<img src="docs/media/minigames-teacher.webp" width="100%" alt="A student solves a Russian crossword. The teacher switches groups, reviews plant health and opens the species and lesson material editors.">

## Engineering benchmarks

| Check | Result | Evidence |
| --- | ---: | --- |
| Vitest suite | **68/68 passed** | `npm test` across 9 test files |
| Peak server RSS | **78.6 MiB** | Local SQLite [full-stack run](scripts/verify-fullstack.mjs), sampled every 100 ms |
| Maximum vertical spread of the root collar | **< 0.025 px** | [18 plates](verification/species-stages/report.json) at 390, 768 and 1440 px in both themes |
| Stem seam against the uncut illustration | **ΔRGB = 0** | [27 comparisons](verification/species-stages/report.json) across daylight, hail and damage states |
| External runtime requests | **0** | [Offline browser run](verification/species-stages/report.json) |
| App animation frames with reduced motion | **0** | [Instrumented Chromium checks](scripts/verify-species-stages.mjs) |
| Known dependency vulnerabilities | **0** | `npm audit` on the committed lockfile |

## Architecture

The browser and server share the same TypeScript rules for grading, timed events and plant health. A check of `/api/health` at startup selects shared server storage or a browser-local archive. The two stores stay separate.

| Module | Responsibility |
| --- | --- |
| [`src/domain/`](src/domain/) | Simulation, growing conditions, stage progression and answer evaluation |
| [`src/content/`](src/content/) | Species, lessons, anatomical notes, plate coordinates and soil masks |
| [`src/components/`](src/components/) | Canvas particles and weather, map projection, layered illustrations and the inspector |
| [`src/services/storage/`](src/services/storage/) | Cookie-authenticated `/api` requests, teacher updates and a `localStorage` fallback |
| [`server/`](server/) | Express API, bcryptjs password hashes and JWTs in HttpOnly cookies. `DB_CLIENT` selects SQLite (`node:sqlite`) or PostgreSQL (`pg`) in `.env`. |

[File uploads](server/files.ts) pass a MIME allowlist, extension and content checks. A SHA-256 digest identifies each file at `/api/files/<hash>`, so identical uploads share one stored object.

## Quick start

Use **Node.js 26** and npm. Run these commands from the repository root. Skip the copy step if you already have a `.env` file.

### Full stack

```sh
cp .env.example .env
npm ci
npm run build && npm run build:server && npm run start:server
```

Open [localhost:3001](http://localhost:3001). The default SQLite setup seeds a fresh database with student `anna@baobab.edu` and teacher `teacher@baobab.edu`. Both use the local demo password `baobab`. Use separate browser profiles to try both roles together.

Set `SITE_DEMO=true` in `.env` and restart the server to show **Режим жюри**. This mode lets you jump between stages, trigger hail and switch roles in a local archive. Exit to resume the server session.

### Standalone demo

After `npm ci`, run the preview without a backend or an internet connection.

```sh
npm run demo
```

Open [127.0.0.1:4173](http://127.0.0.1:4173) and select **Открыть демо** to start with a spruce sapling. The preview builds into `tmp/demo/` and keeps progress in the current browser profile.

### Verification

Run after building the client and server. Install Chromium while online.

```sh
npm test
npx tsc --noEmit
npx playwright install chromium
npm run verify:fullstack
```

Before deploying, disable demo seeding and configure the production secrets. See [docs/deploy.md](docs/deploy.md) for the Russian VPS deployment guide, PostgreSQL setup and API reference.
