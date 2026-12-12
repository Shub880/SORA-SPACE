/**
 * SORA Extensible Space Registry
 * -------------------------------------------------------------------------
 * Want to add a new Space in the future (e.g., Reading List, Study Tracker,
 * Finance, Habit Matrix)?
 * 1. Create a module in js/modules/<your-space>.js exporting `render(container)`.
 * 2. Register it in the SPACES array below.
 * The Hub Portal, Floating Dock Switcher, Keyboard Shortcuts, and Router
 * pick it up automatically.
 */

import { renderAnimeSpace, getAnimeSummary } from '../modules/anime.js';
import { renderFocusSpace, getFocusSummary } from '../modules/focus.js';

export const SPACES = [
  {
    id: 'anime',
    route: '#/anime',
    name: 'Anime Vault',
    shortName: 'Anime',
    icon: 'anime',
    accent: 'sapphire',
    shortcut: '1',
    description: 'Curate your watchlist, search live MyAnimeList metadata, and flip between Watching and Watched in one tap.',
    getSummary: getAnimeSummary,
    render: renderAnimeSpace,
  },
  {
    id: 'focus',
    route: '#/focus',
    name: 'Daily Focus',
    shortName: 'Focus',
    icon: 'focus',
    accent: 'amber',
    shortcut: '2',
    description: 'Time-blocked daily tasks, deadline awareness, and a fullscreen Deep Focus sanctuary to silence distractions.',
    getSummary: getFocusSummary,
    render: renderFocusSpace,
  },
];

export function getSpaceById(id) {
  return SPACES.find((s) => s.id === id) || null;
}
