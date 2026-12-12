/**
 * SORA Reactive State Store (localStorage + JSON Export/Import)
 * Starts with a 100% clean, empty personal slate — zero pre-populated clutter.
 */

const STORAGE_KEY = 'sora_space_v2';

const DEFAULT_STATE = {
  theme: 'obsidian',
  anime: [],
  tasks: [],
  focusStats: {
    sessionsCompleted: 0,
    minutesFocused: 0,
    streakDays: 0,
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
      theme: parsed.theme === 'glacier' ? 'glacier' : 'obsidian',
      anime: Array.isArray(parsed.anime) ? parsed.anime : [],
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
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

export function clearAllData() {
  state = structuredClone(DEFAULT_STATE);
  persist();
  listeners.forEach((fn) => fn(state));
}

export function uid(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
