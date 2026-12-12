/**
 * SORA Hub Portal — Precision Watch-Atelier Spatial Space Chooser
 * Features a live-sweeping SVG horological chronometer dial, architectural
 * corner reticles, engraved module indices, and GSAP Portal Surge transitions.
 */

import { SPACES } from '../core/registry.js';
import { getState } from '../core/store.js';
import { icon } from '../../assets/icons.js';
import { escapeHtml } from '../core/toast.js';

let clockRafId = null;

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

function buildChronometerDialSvg() {
  let ticks = '';
  for (let i = 0; i < 60; i++) {
    const angle = i * 6;
    const major = i % 5 === 0;
    const y1 = major ? 4.5 : 5.5;
    const y2 = major ? 9.5 : 7.8;
    const opacity = major ? '0.68' : '0.24';
    const width = major ? '1.15' : '0.65';
    ticks += `<line x1="32" y1="${y1}" x2="32" y2="${y2}" stroke="currentColor" stroke-width="${width}" opacity="${opacity}" transform="rotate(${angle} 32 32)" />`;
  }
  return `
    <svg class="atelier-dial" viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="30.5" fill="none" stroke="currentColor" stroke-width="0.75" opacity="0.22" />
      <circle cx="32" cy="32" r="24" fill="none" stroke="currentColor" stroke-width="0.5" opacity="0.08" />
      ${ticks}
      <line id="dial-hour" x1="32" y1="32" x2="32" y2="17" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity="0.88" />
      <line id="dial-min" x1="32" y1="32" x2="32" y2="12" stroke="currentColor" stroke-width="1.15" stroke-linecap="round" opacity="0.92" />
      <line id="dial-sec" x1="32" y1="36" x2="32" y2="9.5" stroke="currentColor" stroke-width="0.7" stroke-linecap="round" opacity="0.65" />
      <circle cx="32" cy="32" r="2.1" fill="currentColor" opacity="0.92" />
    </svg>
  `;
}

export function renderHub(container, navigate) {
  cancelAnimationFrame(clockRafId);
  const state = getState();
  const now = new Date();
  const greeting = getGreeting(now.getHours());

  const cardsHtml = SPACES.map((space, idx) => {
    const summary = space.getSummary(state);
    const pct = typeof summary.pct === 'number' ? Math.max(0, Math.min(100, summary.pct)) : 0;
    const indexCode = `${String(idx + 1).padStart(2, '0')} / ${space.id === 'anime' ? 'ARCHIVE' : 'CHRONO'}`;

    return `
      <button
        type="button"
        class="portal-card glass-surface glass-interactive atelier-corners"
        data-space-id="${escapeHtml(space.id)}"
        data-accent="${escapeHtml(space.accent)}"
        aria-label="Open ${escapeHtml(space.name)}"
      >
        <div class="portal-rim-sweep" aria-hidden="true"></div>
        <div class="portal-aura" aria-hidden="true"></div>
        <div>
          <div class="portal-top">
            <div class="portal-top-left">
              <span class="portal-icon-box" aria-hidden="true">${icon(space.icon)}</span>
              <span class="portal-index-tag">${indexCode}</span>
            </div>
            <span class="portal-shortcut">Key ${escapeHtml(space.shortcut)}</span>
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
      <div class="hub-telemetry-strip" aria-hidden="true">
        <span class="telemetry-item"><span class="telemetry-dot"></span>SORA PRIVATE SANCTUARY</span>
        <span class="telemetry-rule"></span>
        <span class="telemetry-item">REV. 05 // ${SPACES.length} MODULES ONLINE</span>
      </div>

      <div class="hub-intro">
        <div class="hub-greeting-wrap">
          <div class="hub-date-line">${escapeHtml(formatDate(now))}</div>
          <h1 class="hub-headline">${escapeHtml(greeting)}, choose your <span class="serif-accent">space.</span></h1>
        </div>
        <div class="hub-clock-block">
          ${buildChronometerDialSvg()}
          <div class="hub-clock-readout">
            <div class="hub-clock-time" id="hub-live-clock">${formatClock(now)}</div>
            <div class="hub-clock-meta">LOCAL CHRONO · ${SPACES.length} SPACES</div>
          </div>
        </div>
      </div>

      <div class="portal-grid">
        ${cardsHtml}
      </div>

      <div class="hub-extension-bar glass-surface">
        <div class="hub-extension-info">
          ${icon('layers')}
          <span>Extensible architecture — register future modules in <code class="hub-extension-code">js/core/registry.js</code></span>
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
        tl.to(others, { autoAlpha: 0, scale: 0.96, duration: 0.22, ease: 'power2.in' }, 0)
          .to(
            container.querySelectorAll('.hub-intro, .hub-extension-bar, .hub-telemetry-strip'),
            { autoAlpha: 0, y: -10, duration: 0.2, ease: 'power2.in' },
            0
          )
          .to(card, { scale: 1.025, autoAlpha: 0, duration: 0.26, ease: 'power3.in' }, 0.04);
      } else {
        navigate(`#/${id}`);
      }
    });
  });

  // Live sweeping horological dial + digital chronometer
  const clockEl = container.querySelector('#hub-live-clock');
  const hHand = container.querySelector('#dial-hour');
  const mHand = container.querySelector('#dial-min');
  const sHand = container.querySelector('#dial-sec');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lastSec = -1;

  function tickClock() {
    if (!document.body.contains(clockEl)) return;
    const d = new Date();
    const s = d.getSeconds();
    if (s !== lastSec) {
      clockEl.textContent = formatClock(d);
      lastSec = s;
    }
    const ms = reduceMotion ? 0 : d.getMilliseconds();
    const secAngle = (s + ms / 1000) * 6;
    const minAngle = (d.getMinutes() + s / 60) * 6;
    const hourAngle = ((d.getHours() % 12) + d.getMinutes() / 60) * 30;
    if (sHand) sHand.setAttribute('transform', `rotate(${secAngle.toFixed(2)} 32 32)`);
    if (mHand) mHand.setAttribute('transform', `rotate(${minAngle.toFixed(2)} 32 32)`);
    if (hHand) hHand.setAttribute('transform', `rotate(${hourAngle.toFixed(2)} 32 32)`);
    if (!reduceMotion) clockRafId = requestAnimationFrame(tickClock);
  }
  tickClock();

  // Choreographed GSAP Timeline Entrance
  if (window.gsap && !reduceMotion) {
    const tl = window.gsap.timeline({ defaults: { ease: 'power3.out' } });
    tl.fromTo(
      container.querySelector('.hub-telemetry-strip'),
      { autoAlpha: 0, y: -6 },
      { autoAlpha: 1, y: 0, duration: 0.45 },
      0
    )
      .fromTo(
        container.querySelector('.hub-date-line'),
        { autoAlpha: 0, y: 8 },
        { autoAlpha: 1, y: 0, duration: 0.45 },
        0.04
      )
      .fromTo(
        container.querySelector('.hub-headline'),
        { autoAlpha: 0, y: 22, clipPath: 'inset(0 0 100% 0)' },
        { autoAlpha: 1, y: 0, clipPath: 'inset(0 0 0% 0)', duration: 0.72, clearProps: 'clipPath,transform' },
        0.08
      )
      .fromTo(
        container.querySelector('.hub-clock-block'),
        { autoAlpha: 0, x: 14 },
        { autoAlpha: 1, x: 0, duration: 0.58, clearProps: 'transform' },
        0.14
      )
      .fromTo(
        cards,
        { autoAlpha: 0, y: 24, scale: 0.975 },
        { autoAlpha: 1, y: 0, scale: 1, duration: 0.66, stagger: 0.1, clearProps: 'transform' },
        0.18
      )
      .fromTo(
        container.querySelector('.hub-extension-bar'),
        { autoAlpha: 0, y: 14 },
        { autoAlpha: 1, y: 0, duration: 0.52, clearProps: 'transform' },
        0.34
      );
  }
}

export function cleanupHub() {
  cancelAnimationFrame(clockRafId);
}
