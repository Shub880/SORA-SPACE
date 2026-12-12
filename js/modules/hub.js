/**
 * SORA Hub Portal — Choreographed Spatial Space Chooser
 */

import { SPACES } from '../core/registry.js';
import { getState } from '../core/store.js';
import { icon } from '../../assets/icons.js';
import { escapeHtml } from '../core/toast.js';

let clockInterval = null;

function getGreeting(hour) {
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  if (hour >= 17 && hour < 22) return 'Good evening';
  return 'Quiet night';
}

function formatClock(now) {
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

function formatDate(now) {
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(now);
}

export function renderHub(container, navigate) {
  clearInterval(clockInterval);
  const state = getState();
  const now = new Date();
  const greeting = getGreeting(now.getHours());

  const cardsHtml = SPACES.map((space) => {
    const summary = space.getSummary(state);
    const pct = typeof summary.pct === 'number' ? Math.max(0, Math.min(100, summary.pct)) : 0;

    return `
      <button
        type="button"
        class="portal-card glass-surface glass-interactive"
        data-space-id="${escapeHtml(space.id)}"
        data-accent="${escapeHtml(space.accent)}"
        aria-label="Open ${escapeHtml(space.name)}"
      >
        <div class="portal-rim-sweep" aria-hidden="true"></div>
        <div class="portal-aura" aria-hidden="true"></div>
        <div>
          <div class="portal-top">
            <span class="portal-icon-box" aria-hidden="true">${icon(space.icon)}</span>
            <span class="portal-shortcut">Press ${escapeHtml(space.shortcut)}</span>
          </div>
          <div class="portal-body">
            <h2 class="portal-title">${escapeHtml(space.name)}</h2>
            <p class="portal-desc">${escapeHtml(space.description)}</p>
          </div>
        </div>
        <div>
          <div class="portal-meter-wrap" aria-hidden="true">
            <div class="portal-meter-track">
              <div class="portal-meter-fill" style="width: ${pct}%"></div>
            </div>
          </div>
          <div class="portal-footer">
            <div class="portal-live-stats">
              <span class="portal-stat-primary">${escapeHtml(summary.primary)}</span>
              <span class="portal-stat-secondary">${escapeHtml(summary.secondary)}</span>
            </div>
            <span class="portal-enter-arrow" aria-hidden="true">${icon('arrowRight')}</span>
          </div>
        </div>
      </button>
    `;
  }).join('');

  container.innerHTML = `
    <section class="hub-view" aria-label="Choose your space">
      <div class="hub-intro">
        <div class="hub-greeting-wrap">
          <div class="hub-date-line">${escapeHtml(formatDate(now))}</div>
          <h1 class="hub-headline">${escapeHtml(greeting)}, choose your <span class="serif-accent">space.</span></h1>
        </div>
        <div class="hub-clock-block">
          <div class="hub-clock-time" id="hub-live-clock">${formatClock(now)}</div>
          <div class="hub-clock-meta">Local time · ${SPACES.length} active spaces</div>
        </div>
      </div>

      <div class="portal-grid">
        ${cardsHtml}
      </div>

      <div class="hub-extension-bar glass-surface">
        <div class="hub-extension-info">
          ${icon('layers')}
          <span>Built to grow — register future spaces in <code class="hub-extension-code">js/core/registry.js</code></span>
        </div>
        <div class="hub-shortcuts-hint">
          <span><kbd class="kbd-chip">1</kbd> Anime</span>
          <span><kbd class="kbd-chip">2</kbd> Focus</span>
          <span><kbd class="kbd-chip">Esc</kbd> Hub</span>
        </div>
      </div>
    </section>
  `;

  // Portal Surge Exit Transition on click
  const cards = Array.from(container.querySelectorAll('.portal-card'));
  cards.forEach((card) => {
    card.addEventListener('click', () => {
      const id = card.getAttribute('data-space-id');
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (window.gsap && !reduceMotion) {
        const others = cards.filter((c) => c !== card);
        const tl = window.gsap.timeline({
          onComplete: () => navigate(`#/${id}`),
        });
        tl.to(others, { autoAlpha: 0, scale: 0.94, duration: 0.22, ease: 'power2.in' }, 0)
          .to(container.querySelectorAll('.hub-intro, .hub-extension-bar'), { autoAlpha: 0, y: -12, duration: 0.2, ease: 'power2.in' }, 0)
          .to(card, { scale: 1.03, autoAlpha: 0, duration: 0.26, ease: 'power3.in' }, 0.04);
      } else {
        navigate(`#/${id}`);
      }
    });
  });

  const clockEl = container.querySelector('#hub-live-clock');
  clockInterval = setInterval(() => {
    if (!document.body.contains(clockEl)) {
      clearInterval(clockInterval);
      return;
    }
    clockEl.textContent = formatClock(new Date());
  }, 1000);

  // Choreographed GSAP Timeline Entrance
  if (window.gsap && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const tl = window.gsap.timeline({ defaults: { ease: 'power4.out' } });
    tl.fromTo(
      container.querySelector('.hub-date-line'),
      { autoAlpha: 0, y: 10 },
      { autoAlpha: 1, y: 0, duration: 0.45 },
      0
    )
      .fromTo(
        container.querySelector('.hub-headline'),
        { autoAlpha: 0, y: 24, clipPath: 'inset(0 0 100% 0)' },
        { autoAlpha: 1, y: 0, clipPath: 'inset(0 0 0% 0)', duration: 0.65, clearProps: 'clipPath,transform' },
        0.05
      )
      .fromTo(
        container.querySelector('.hub-clock-block'),
        { autoAlpha: 0, x: 14 },
        { autoAlpha: 1, x: 0, duration: 0.55, clearProps: 'transform' },
        0.12
      )
      .fromTo(
        cards,
        { autoAlpha: 0, y: 28, scale: 0.96 },
        { autoAlpha: 1, y: 0, scale: 1, duration: 0.62, stagger: 0.1, clearProps: 'transform' },
        0.16
      )
      .fromTo(
        container.querySelector('.hub-extension-bar'),
        { autoAlpha: 0, y: 16 },
        { autoAlpha: 1, y: 0, duration: 0.5, clearProps: 'transform' },
        0.32
      );
  }
}

export function cleanupHub() {
  clearInterval(clockInterval);
}
