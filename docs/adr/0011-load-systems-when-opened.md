# 11. Download a system when it's opened

- **Status:** Accepted
- **Date:** 2026-12-09

## Context

The app was one JavaScript file: 1.4 MB, or 420 KB gzipped. Most of it was lesson text, more than half from the fundamentals' 66 lessons. Everyone downloaded all of it before the home page appeared, even though the home page shows only names, lesson counts and progress. Opening the ride-hailing app also meant downloading every fundamentals lesson.

The home page couldn't just leave the systems out. It counts each system's lessons, links each fundamentals track to its first lesson, and shows how many you've finished. The router also checks that a lesson in the URL exists. All of that came from building every system's lessons in the browser.

## Decision

Split the download in three:

- **The home page**: React, the home page and its posters, and a catalog of every system's name, tagline, part count, lesson ids and tracks.
- **A system's page**: the lesson and Explore freely screens, the diagram, the simulation, the glossary and zod. It's fetched when a system is opened (`src/ui/preload.ts`).
- **Each system**: its own file, fetched when it's opened (`src/systems/sources.ts`). The fundamentals are one of these.

The catalog is worked out from the systems themselves when the site is built, so it can't drift from them. `vite.config.ts` serves it as `virtual:catalog`. It loads `src/systems/outline.ts` in Node with Vite's `runnerImport`, which parses every system and builds its lessons. In development it's made again on the next page load after a system or lesson changes. Because the build parses every system, a broken one now fails the build, not just the page.

Lesson ticks moved to their own small store (`src/progress.ts`), so the home page can show them without loading the simulation.

Pointing at a card on the home page, or focusing it, starts both downloads, so they're usually done by the click. A page opened from a link fetches the page's code and the system at the same time, not one after the other.

## Consequences

- The home page needs 80 KB of JavaScript gzipped, down from 420 KB.
- Opening an app like ride-hailing downloads about 120 KB more. The fundamentals, with all 66 lessons, are about 320 KB, still one file.
- A slow download shows "Loading the lessons…", and only after 0.3 s, so a quick one doesn't flash it. A failed one says so, with a button to try again, instead of a blank page.
- After a new version goes live, a page left open may ask for files that are gone. The app reloads once to get the new version (`vite:preloadError` in `src/main.tsx`).
- A new system must be added to `sources.ts` under its id. The build checks the id matches.
- `runnerImport` is marked experimental in Vite 8. If it changes, the catalog could instead be written to a file by a script and checked in CI.
- The fundamentals could be split further, a track per file, so opening one track doesn't download all eleven. That needs each track's lesson text kept apart from its parts and journeys.
