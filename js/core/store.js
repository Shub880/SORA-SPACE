/**
 * SORA Reactive State Store (localStorage + JSON Export/Import)
 * Zero dependencies, versioned schema, instant persistence.
 */

const STORAGE_KEY = 'sora_space_v1';

const DEFAULT_STATE = {
  theme: 'obsidian',
  anime: [
    {
      id: 'ani-1',
      title: 'Bleach: Thousand-Year Blood War',
      status: 'watching',
      watched: 32,
      total: 52,
      score: 9.2,
      genres: 'Action · Supernatural',
      year: 2024,
      poster: 'https://cdn.myanimelist.net/images/anime/1908/135431l.jpg',
      notes: 'Cour 4 hype — watch 1080p subbed with full OST volume.',
      updatedAt: Date.now() - 3600000 * 2,
    },
    {
      id: 'ani-2',
      title: 'Frieren: Beyond Journey’s End',
      status: 'watching',
      watched: 16,
      total: 28,
      score: 9.4,
      genres: 'Adventure · Drama · Fantasy',
      year: 2023,
      poster: 'https://cdn.myanimelist.net/images/anime/1015/138006l.jpg',
      notes: 'Quiet evening watch — incredible soundtrack and pacing.',
      updatedAt: Date.now() - 3600000 * 8,
    },
    {
      id: 'ani-3',
      title: 'Vinland Saga',
      status: 'planned',
      watched: 0,
      total: 24,
      score: 8.8,
      genres: 'Action · Historical · Seinen',
      year: 2019,
      poster: 'https://cdn.myanimelist.net/images/anime/1500/103005l.jpg',
      notes: 'Start right after finishing current arc.',
      updatedAt: Date.now() - 86400000,
    },
    {
      id: 'ani-4',
      title: 'Cyberpunk: Edgerunners',
      status: 'completed',
      watched: 10,
      total: 10,
      score: 8.9,
      genres: 'Sci-Fi · Action',
      year: 2022,
      poster: 'https://cdn.myanimelist.net/images/anime/1818/126435l.jpg',
      notes: 'Compact, kinetic, unforgettable finale.',
      updatedAt: Date.now() - 86400000 * 4,
    },
  ],
  tasks: [
    {
      id: 'tsk-1',
      title: 'Deep study block — complete two chapters without phone',
      time: '08:00',
      duration: 50,
      block: 'morning',
      priority: 'essential',
      daily: true,
      done: true,
      createdAt: Date.now() - 3600000 * 5,
    },
    {
      id: 'tsk-2',
      title: 'Review practice problems & mark weak concepts',
      time: '14:30',
      duration: 45,
      block: 'afternoon',
      priority: 'essential',
      daily: true,
      done: false,
      createdAt: Date.now() - 3600000 * 3,
    },
    {
      id: 'tsk-3',
      title: '30-minute workout or walk outdoors (zero screens)',
      time: '17:30',
      duration: 30,
      block: 'afternoon',
      priority: 'normal',
      daily: true,
      done: false,
      createdAt: Date.now() - 3600000 * 2,
    },
    {
      id: 'tsk-4',
      title: 'Clear desk & plan tomorrow’s top 3 priorities',
      time: '21:00',
      duration: 15,
      block: 'evening',
      priority: 'essential',
      daily: true,
      done: false,
      createdAt: Date.now() - 3600000,
    },
    {
      id: 'tsk-5',
      title: 'Reward: 1 episode from Anime Vault after finishing tasks',
      time: '21:30',
      duration: 25,
      block: 'evening',
      priority: 'low',
      daily: false,
      done: false,
      createdAt: Date.now() - 1800000,
    },
  ],
  focusStats: {
    sessionsCompleted: 3,
    minutesFocused: 75,
    streakDays: 4,
    lastActiveDate: new Date().toISOString().slice(0, 10),
  },
};

const listeners = new Set();
let state = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    return {
      theme: parsed.theme || DEFAULT_STATE.theme,
      anime: Array.isArray(parsed.anime) ? parsed.anime : structuredClone(DEFAULT_STATE.anime),
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : structuredClone(DEFAULT_STATE.tasks),
      focusStats: { ...DEFAULT_STATE.focusStats, ...(parsed.focusStats || {}) },
    };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('SORA: localStorage write failed', err);
  }
}

export function getState() {
  return state;
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function updateState(mutator) {
  mutator(state);
  persist();
  listeners.forEach((fn) => fn(state));
}

export function exportJSON() {
  return JSON.stringify(state, null, 2);
}

export function importJSON(jsonString) {
  const parsed = JSON.parse(jsonString);
  if (!parsed || typeof parsed !== 'object') throw new Error('Invalid SORA backup file');
  state = {
    theme: parsed.theme === 'glacier' ? 'glacier' : 'obsidian',
    anime: Array.isArray(parsed.anime) ? parsed.anime : [],
    tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
    focusStats: { ...DEFAULT_STATE.focusStats, ...(parsed.focusStats || {}) },
  };
  persist();
  listeners.forEach((fn) => fn(state));
}

export function resetToDefaults() {
  state = structuredClone(DEFAULT_STATE);
  persist();
  listeners.forEach((fn) => fn(state));
}

export function uid(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
