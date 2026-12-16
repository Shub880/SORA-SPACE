# SORA — Personal Operating Space

**Live site:** https://shub880.github.io/SORA-SPACE/

SORA is a lightweight, browser-based personal dashboard for tracking anime and getting daily work done without clutter or logins. Everything stays in your browser's `localStorage` (starting completely empty), with one-click JSON export/import if you want to back up or move your data.

## What's Inside

- **Hub (`#/`)** — Shows the time of day, live analog and digital clocks, and quick-launch cards with your current progress across spaces.
- **Anime Vault (`#/anime`)** — A clean watchlist focused on **To Watch**, **Watching**, and **Watched** (no episode counter bloat). Search shows with live lookups (AniList with Kitsu and Jikan/MyAnimeList fallbacks), preview cover art, studio, genres, and synopsis in a popup before adding, or filter and sort your saved list.
- **Daily Focus (`#/focus`)** — A time-blocked planner (Morning, Afternoon, Evening, Anytime) with overdue highlights, daily routines that reset via **Start New Day**, and momentum/streak stats. Includes a fullscreen **Deep Focus** timer (15–60 min presets) with optional ambient rain noise.
- **Themes & Shortcuts** — Switch between **Obsidian** (dark) and **Glacier** (light) themes from the top bar, or jump between spaces with `1`, `2`, and `Esc`.

## Tech & Structure

Plain HTML, CSS, and native ES modules (with GSAP for transitions and a WebGL2 backdrop that falls back to Canvas 2D) — no bundler or build step required, served directly via GitHub Pages.

```text
SORA-SPACE/
├── index.html
├── assets/               # Favicon and inline SVG icons
├── styles/               # Theme tokens, glass UI, and space-specific CSS
└── js/
    ├── main.js           # Hash router, theme switcher, shortcuts, JSON backup
    ├── core/             # Registry, localStorage store, backdrop, physics, toasts
    └── modules/          # hub.js, anime.js, focus.js
```

## Adding a New Space

1. Create `js/modules/your-space.js` exporting `renderYourSpace(container)` and `getYourSpaceSummary(state)`.
2. Register it in `SPACES` inside `js/core/registry.js`.
3. Its Hub card, dock button, `#/your-space` route, and number shortcut wire up automatically.
