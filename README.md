# SORA — Personal Operating Space

A modular, Apple Liquid Glass personal web application combining an **Anime Vault** (clean watchlist with live MyAnimeList search via Jikan API and instant Watching / Watched status toggles) and a **Daily Focus** workspace (time-blocked tasks + fullscreen Deep Focus sanctuary), architected so you can plug in new personal spaces anytime.

Built with native HTML, CSS, ES Modules, GSAP 3, and a custom WebGL2 GLSL liquid caustic backdrop — **zero build step required** for GitHub Pages. Starts 100% clean with zero pre-loaded items.

## Deploy to GitHub Pages

1. Unzip and push all files in this folder to your GitHub repository (keep `index.html` at the repository root).
2. Open your repository on GitHub → **Settings** → **Pages**.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch**, select `main` and `/ (root)`, then click **Save**.
4. Your site will be live in ~1 minute at `https://<your-username>.github.io/<repo-name>/`.

## Project Structure

```text
sora-space/
├── index.html
├── assets/
│   ├── favicon.svg
│   └── icons.js
├── styles/
│   ├── tokens.css        # Obsidian (dark) & Glacier (light) Liquid Glass tokens
│   ├── base.css          # Reset, typography, buttons, form controls
│   ├── glass.css         # Optical blur, animated prismatic rims, floating dock, modals
│   ├── hub.css           # Spatial Space Chooser portal
│   ├── anime.css         # Full-bleed poster cards, 3-state status toggle, empty sanctuary
│   └── focus.css         # Time-blocked daily list & Deep Focus Sanctuary
└── js/
    ├── main.js           # Hash router, theme engine, dock indicator, JSON backup
    ├── core/
    │   ├── registry.js   # <-- Add new Spaces here
    │   ├── store.js      # Clean-slate localStorage persistence + JSON export/import
    │   ├── backdrop.js   # WebGL2 GLSL ES 3.00 domain-warped liquid caustic shader
    │   ├── glass-physics.js # Cursor-tracked specular sheen & GSAP magnetic physics
    │   └── toast.js
    └── modules/
        ├── hub.js
        ├── anime.js
        └── focus.js
```

## How to Add a New Space Later

1. Create `js/modules/your-space.js` exporting `renderYourSpace(container)` and `getYourSpaceSummary(state)`.
2. Add an entry to `SPACES` inside `js/core/registry.js`.
3. The Hub Portal card, Floating Dock button, Hash Router (`#/your-space`), and keyboard shortcut (`3`, `4`, etc.) will wire themselves automatically.
