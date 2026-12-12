/**
 * SORA Application Bootstrap & Spatial Hash Router
 */

import { SPACES, getSpaceById } from './core/registry.js';
import { getState, updateState, exportJSON, importJSON, clearAllData } from './core/store.js';
import { initAmbientBackdrop } from './core/backdrop.js';
import { initGlassPhysics } from './core/glass-physics.js';
import { renderHub, cleanupHub } from './modules/hub.js';
import { icon } from '../assets/icons.js';
import { showToast } from './core/toast.js';

const stage = document.getElementById('app-stage');
const switcherEl = document.getElementById('space-switcher');
const indicatorEl = document.getElementById('switcher-indicator');
const themeBtn = document.getElementById('btn-theme');
const backupBtn = document.getElementById('btn-backup');

let currentRoute = 'hub';

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', theme === 'glacier' ? '#EAF1FA' : '#03050A');
  const slot = themeBtn?.querySelector('[data-icon="theme"]');
  if (slot) slot.innerHTML = theme === 'glacier' ? icon('moon') : icon('sun');
}

function buildSwitcher() {
  const navItems = [
    { id: 'hub', route: '#/', label: 'Hub', iconName: 'hub' },
    ...SPACES.map((s) => ({ id: s.id, route: s.route, label: s.shortName, iconName: s.icon })),
  ];

  switcherEl.querySelectorAll('.switcher-btn').forEach((n) => n.remove());
  navItems.forEach((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'switcher-btn';
    btn.dataset.navId = item.id;
    btn.innerHTML = `${icon(item.iconName)}<span class="label">${item.label}</span>`;
    btn.addEventListener('click', () => navigate(item.route));
    switcherEl.appendChild(btn);
  });
}

function updateSwitcherIndicator(activeId) {
  const buttons = switcherEl.querySelectorAll('.switcher-btn');
  let activeBtn = null;
  buttons.forEach((b) => {
    const match = b.dataset.navId === activeId;
    b.classList.toggle('is-active', match);
    b.setAttribute('aria-current', match ? 'page' : 'false');
    if (match) activeBtn = b;
  });

  if (activeBtn && indicatorEl) {
    indicatorEl.style.width = `${activeBtn.offsetWidth}px`;
    indicatorEl.style.transform = `translateX(${activeBtn.offsetLeft}px)`;
    indicatorEl.style.opacity = '1';
  }
}

export function navigate(hash) {
  if (window.location.hash !== hash) {
    window.location.hash = hash;
  } else {
    renderRoute();
  }
}

function renderRoute() {
  const rawHash = (window.location.hash || '#/').replace(/^#\/?/, '').trim();
  const space = rawHash ? getSpaceById(rawHash) : null;
  const routeKey = space ? space.id : 'hub';

  cleanupHub();
  currentRoute = routeKey;

  const renderContent = () => {
    if (space) {
      document.title = `${space.name} — SORA`;
      space.render(stage, navigate, true);
    } else {
      document.title = 'SORA — Personal Operating Space';
      renderHub(stage, navigate);
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
    requestAnimationFrame(() => updateSwitcherIndicator(routeKey));
  };

  if (window.gsap && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    window.gsap.killTweensOf(stage);
    renderContent();
    window.gsap.fromTo(
      stage,
      { autoAlpha: 0, y: 10 },
      { autoAlpha: 1, y: 0, duration: 0.34, ease: 'power3.out', clearProps: 'transform' }
    );
  } else {
    renderContent();
  }
}

function openBackupModal() {
  const modalRoot = document.getElementById('modal-root');
  if (!modalRoot) return;

  modalRoot.hidden = false;
  modalRoot.innerHTML = `
    <div class="modal-panel" role="dialog" aria-modal="true" aria-labelledby="backup-heading">
      <div class="modal-head">
        <h2 id="backup-heading">Data Backup & Portability</h2>
        <button type="button" class="btn btn-glass btn-icon" data-close-modal aria-label="Close modal">${icon('close')}</button>
      </div>
      <div class="modal-body">
        <p style="font-size:var(--text-sm);color:var(--ink-secondary);line-height:1.55;">
          All your Anime Vault entries and Daily Focus tasks are saved locally in your browser. Export a JSON snapshot anytime to move between devices or keep a backup in GitHub.
        </p>
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          <button type="button" class="btn btn-primary" id="btn-export-json">${icon('backup')} Download JSON Backup</button>
          <label class="btn btn-glass" style="cursor:pointer;">
            Import JSON Backup
            <input type="file" id="input-import-json" accept="application/json,.json" hidden />
          </label>
        </div>
        <div style="padding-top:14px;border-top:1px solid var(--divider);display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
          <span style="font-size:var(--text-xs);color:var(--ink-muted);">Wipe all saved anime and tasks to start completely empty.</span>
          <button type="button" class="btn btn-danger btn-sm" id="btn-reset-data">Clear All Data</button>
        </div>
      </div>
    </div>
  `;

  if (window.gsap && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    window.gsap.fromTo(
      modalRoot.querySelector('.modal-panel'),
      { autoAlpha: 0, y: 20, scale: 0.96 },
      { autoAlpha: 1, y: 0, scale: 1, duration: 0.32, ease: 'power3.out' }
    );
  }

  const close = () => {
    modalRoot.hidden = true;
    modalRoot.innerHTML = '';
  };

  modalRoot.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', close));
  modalRoot.addEventListener('click', (e) => {
    if (e.target === modalRoot) close();
  });

  modalRoot.querySelector('#btn-export-json').addEventListener('click', () => {
    const blob = new Blob([exportJSON()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sora-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup downloaded', 'success');
  });

  modalRoot.querySelector('#input-import-json').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        importJSON(String(reader.result));
        applyTheme(getState().theme);
        close();
        renderRoute();
        showToast('Backup restored successfully', 'success');
      } catch {
        showToast('Invalid JSON backup file', 'danger');
      }
    };
    reader.readAsText(file);
  });

  modalRoot.querySelector('#btn-reset-data').addEventListener('click', () => {
    clearAllData();
    applyTheme(getState().theme);
    close();
    renderRoute();
    showToast('All data cleared', 'amber');
  });
}

function initKeyboardShortcuts() {
  document.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    const inInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    const modalOpen = !document.getElementById('modal-root')?.hidden;
    const sanctuaryOpen = !document.getElementById('focus-sanctuary')?.hidden;

    if (e.key === 'Escape') {
      if (modalOpen) {
        const root = document.getElementById('modal-root');
        root.hidden = true;
        root.innerHTML = '';
        return;
      }
      if (!sanctuaryOpen && currentRoute !== 'hub') {
        navigate('#/');
      }
      return;
    }

    if (inInput || modalOpen || sanctuaryOpen || e.metaKey || e.ctrlKey || e.altKey) return;

    const match = SPACES.find((s) => s.shortcut === e.key);
    if (match) {
      navigate(match.route);
    }
  });
}

function boot() {
  if (window.gsap && window.Flip) {
    window.gsap.registerPlugin(window.Flip);
  }

  applyTheme(getState().theme);

  const backupSlot = backupBtn?.querySelector('[data-icon="backup"]');
  if (backupSlot) backupSlot.innerHTML = icon('backup');

  buildSwitcher();
  initAmbientBackdrop(document.getElementById('ambient-canvas'));
  initGlassPhysics();
  initKeyboardShortcuts();

  themeBtn?.addEventListener('click', () => {
    const next = getState().theme === 'obsidian' ? 'glacier' : 'obsidian';
    updateState((s) => {
      s.theme = next;
    });
    applyTheme(next);
    showToast(`Switched to ${next === 'glacier' ? 'Glacier Light' : 'Obsidian Dark'}`, 'info');
  });

  backupBtn?.addEventListener('click', openBackupModal);
  window.addEventListener('hashchange', renderRoute);
  window.addEventListener('resize', () => updateSwitcherIndicator(currentRoute), { passive: true });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => updateSwitcherIndicator(currentRoute));
  }

  renderRoute();
}

boot();
