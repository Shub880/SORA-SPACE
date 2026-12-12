/**
 * SORA Space 01: Anime Vault
 * Underground archive watchlist with 3-Tier Live Search (AniList -> Kitsu -> Jikan)
 * and effortless 3-state tracking: To Watch · Watching · Watched.
 * Zero episode counter clutter.
 */

import { getState, updateState, uid } from '../core/store.js';
import { icon } from '../../assets/icons.js';
import { showToast, escapeHtml } from '../core/toast.js';

const STATUS_META = [
  { id: 'all', label: 'All' },
  { id: 'watching', label: 'Watching' },
  { id: 'planned', label: 'To Watch' },
  { id: 'watched', label: 'Watched' },
];

const STATUS_LABELS = {
  planned: 'To Watch',
  watching: 'Watching',
  watched: 'Watched',
};

const FALLBACK_GRADIENTS = [
  'radial-gradient(circle at 24% 22%, rgba(226, 232, 244, 0.14), transparent 56%), linear-gradient(155deg, #07080B, #15171D)',
  'radial-gradient(circle at 76% 24%, rgba(196, 202, 214, 0.13), transparent 56%), linear-gradient(155deg, #0A0B0E, #191B22)',
  'radial-gradient(circle at 30% 72%, rgba(183, 196, 188, 0.12), transparent 56%), linear-gradient(155deg, #08090C, #14171A)',
  'radial-gradient(circle at 72% 70%, rgba(214, 220, 232, 0.11), transparent 56%), linear-gradient(155deg, #060709, #171920)',
];

function getFallbackStyle(title = '') {
  let hash = 0;
  for (let i = 0; i < title.length; i++) hash = (hash * 31 + title.charCodeAt(i)) >>> 0;
  return FALLBACK_GRADIENTS[hash % FALLBACK_GRADIENTS.length];
}

/* --------------------------------------------------------------------------
   Resilient 3-Tier Live Anime Search Engine (AniList -> Kitsu -> Jikan)
   Guarantees instant official covers & metadata even if one API rate-limits.
   -------------------------------------------------------------------------- */
async function fetchWithTimeout(url, options = {}, timeoutMs = 6500) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function searchAniList(query, limit = 5) {
  const gql = `
    query ($search: String, $perPage: Int) {
      Page(page: 1, perPage: $perPage) {
        media(search: $search, type: ANIME, sort: SEARCH_MATCH) {
          id
          title { english romaji }
          seasonYear
          startDate { year }
          averageScore
          genres
          coverImage { extraLarge large }
        }
      }
    }
  `;
  const res = await fetchWithTimeout('https://graphql.anilist.co', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ query: gql, variables: { search: query, perPage: limit } }),
  });
  if (!res.ok) throw new Error(`AniList ${res.status}`);
  const data = await res.json();
  const list = data?.data?.Page?.media || [];
  return list.map((m) => ({
    title: m.title?.english || m.title?.romaji || 'Untitled',
    year: m.seasonYear || m.startDate?.year || null,
    score: m.averageScore ? Number((m.averageScore / 10).toFixed(1)) : null,
    genres: (m.genres || []).slice(0, 3).join(' · '),
    poster: m.coverImage?.extraLarge || m.coverImage?.large || '',
    thumb: m.coverImage?.large || m.coverImage?.extraLarge || '',
    source: 'AniList',
  }));
}

async function searchKitsu(query, limit = 5) {
  const res = await fetchWithTimeout(
    `https://kitsu.io/api/edge/anime?filter[text]=${encodeURIComponent(query)}&page[limit]=${limit}`,
    { headers: { Accept: 'application/vnd.api+json' } }
  );
  if (!res.ok) throw new Error(`Kitsu ${res.status}`);
  const data = await res.json();
  const list = data?.data || [];
  return list.map((item) => {
    const attr = item.attributes || {};
    const rating = attr.averageRating ? Number((Number(attr.averageRating) / 10).toFixed(1)) : null;
    const year = attr.startDate ? Number(String(attr.startDate).slice(0, 4)) || null : null;
    return {
      title: attr.titles?.en || attr.canonicalTitle || attr.titles?.en_jp || 'Untitled',
      year,
      score: rating,
      genres: attr.subtype ? String(attr.subtype).toUpperCase() : '',
      poster: attr.posterImage?.large || attr.posterImage?.original || attr.posterImage?.medium || '',
      thumb: attr.posterImage?.small || attr.posterImage?.tiny || attr.posterImage?.medium || '',
      source: 'Kitsu',
    };
  });
}

async function searchJikan(query, limit = 5) {
  const res = await fetchWithTimeout(
    `https://api.jikan.moe/v4/anime?q=${encodeURIComponent(query)}&limit=${limit}`
  );
  if (!res.ok) throw new Error(`Jikan ${res.status}`);
  const data = await res.json();
  const list = data?.data || [];
  return list.map((item) => ({
    title: item.title_english || item.title || 'Untitled',
    year: item.year || (item.aired?.prop?.from?.year ?? null),
    score: item.score ? Number(item.score) : null,
    genres: (item.genres || []).slice(0, 3).map((g) => g.name).join(' · '),
    poster: item.images?.jpg?.large_image_url || item.images?.jpg?.image_url || '',
    thumb: item.images?.jpg?.image_url || '',
    source: 'MyAnimeList',
  }));
}

async function searchLiveAnime(query, limit = 5) {
  const providers = [searchAniList, searchKitsu, searchJikan];
  let lastErr = null;
  for (const fn of providers) {
    try {
      const hits = await fn(query, limit);
      if (hits && hits.length) return hits;
    } catch (err) {
      lastErr = err;
    }
  }
  if (lastErr) throw lastErr;
  return [];
}

let filterState = {
  status: 'all',
  query: '',
  sort: 'updated',
};

export function getAnimeSummary(state) {
  const list = state.anime || [];
  if (!list.length) {
    return {
      primary: 'Empty Vault · Ready to curate',
      secondary: 'Search live catalog to archive your first title',
      pct: 0,
    };
  }
  const watching = list.filter((a) => a.status === 'watching');
  const watched = list.filter((a) => a.status === 'watched');
  const planned = list.filter((a) => a.status === 'planned');
  const pct = Math.round((watched.length / list.length) * 100);
  const spotlight = watching[0] || planned[0] || watched[0];
  return {
    primary: `${watching.length} Watching · ${watched.length} Watched`,
    secondary: spotlight ? `Spotlight: ${spotlight.title}` : `${planned.length} in To Watch`,
    pct,
  };
}

function getFilteredAnime(list) {
  let items = [...list];
  if (filterState.status !== 'all') {
    items = items.filter((a) => a.status === filterState.status);
  }
  if (filterState.query.trim()) {
    const q = filterState.query.trim().toLowerCase();
    items = items.filter((a) => {
      const gStr = Array.isArray(a.genres) ? a.genres.join(' ') : a.genres || '';
      return (
        a.title.toLowerCase().includes(q) ||
        gStr.toLowerCase().includes(q) ||
        (a.notes && a.notes.toLowerCase().includes(q))
      );
    });
  }
  items.sort((a, b) => {
    if (filterState.sort === 'score') return (b.score || 0) - (a.score || 0);
    if (filterState.sort === 'title') return a.title.localeCompare(b.title);
    return (b.updatedAt || 0) - (a.updatedAt || 0);
  });
  return items;
}

export function renderAnimeSpace(container, _navigate, animateEntrance = true) {
  const state = getState();
  const allAnime = state.anime || [];
  const filtered = getFilteredAnime(allAnime);

  const counts = STATUS_META.reduce((acc, s) => {
    acc[s.id] = s.id === 'all' ? allAnime.length : allAnime.filter((a) => a.status === s.id).length;
    return acc;
  }, {});

  const tabsHtml = STATUS_META.map(
    (s) => `
      <button type="button" class="status-tab ${filterState.status === s.id ? 'is-active' : ''}" data-status-filter="${s.id}">
        <span>${s.label}</span>
        <span class="status-count">${counts[s.id]}</span>
      </button>
    `
  ).join('');

  let gridHtml = '';
  if (!allAnime.length) {
    gridHtml = `
      <div class="vault-empty-sanctuary glass-surface">
        <div class="portal-rim-sweep" aria-hidden="true"></div>
        <div class="empty-prism-orb" aria-hidden="true">${icon('anime')}</div>
        <h2>Your Anime Vault is clean.</h2>
        <p>Search the live catalog below to pull official covers and ratings, or archive a title manually.</p>
        <div class="empty-quick-search">
          <input type="text" id="empty-jikan-input" class="glass-input" placeholder="Search anime (e.g. Date A Live, Monster, Frieren)..." />
          <button type="button" class="btn btn-primary magnetic" id="empty-jikan-btn">${icon('search')} Search</button>
        </div>
        <div id="empty-jikan-results" class="empty-quick-results"></div>
        <button type="button" class="btn btn-glass btn-sm" id="btn-empty-manual">${icon('plus')} Or add manually</button>
      </div>
    `;
  } else if (!filtered.length) {
    gridHtml = `
      <div class="empty-state glass-surface" style="grid-column: 1 / -1;">
        <h3>Nothing in ${escapeHtml(STATUS_LABELS[filterState.status] || 'this filter')}</h3>
        <p>Switch tabs above or archive a new title into your vault.</p>
        <button type="button" class="btn btn-primary" id="btn-empty-add">${icon('plus')} Add Anime</button>
      </div>
    `;
  } else {
    gridHtml = filtered
      .map((a) => {
        const genreText = Array.isArray(a.genres) ? a.genres.join(' · ') : a.genres;
        const subParts = [a.year, genreText].filter(Boolean).join(' · ');
        const fbBg = getFallbackStyle(a.title);

        return `
          <article class="anime-card glass-surface glass-interactive" data-anime-id="${escapeHtml(a.id)}" data-status="${escapeHtml(a.status)}">
            <div class="anime-card-bg" data-open-detail="${escapeHtml(a.id)}">
              ${
                a.poster
                  ? `<img class="anime-poster-img" src="${escapeHtml(a.poster)}" alt="${escapeHtml(a.title)} poster" loading="lazy" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';" />
                     <div class="anime-poster-fallback" style="display:none;background:${fbBg};">${escapeHtml(a.title)}</div>`
                  : `<div class="anime-poster-fallback" style="background:${fbBg};">${escapeHtml(a.title)}</div>`
              }
              <div class="anime-poster-scrim"></div>
            </div>

            <div class="anime-card-top" data-open-detail="${escapeHtml(a.id)}">
              <span class="anime-status-badge" data-status="${escapeHtml(a.status)}">${escapeHtml(STATUS_LABELS[a.status] || 'To Watch')}</span>
              ${
                a.score
                  ? `<span class="anime-score-pill">${icon('star').replace('<svg ', '<svg width="11" height="11" ')} ${Number(a.score).toFixed(1)}</span>`
                  : ''
              }
            </div>

            <div class="anime-card-overlay">
              <div data-open-detail="${escapeHtml(a.id)}">
                <h3 class="anime-title" title="${escapeHtml(a.title)}">${escapeHtml(a.title)}</h3>
                <div class="anime-subline">${escapeHtml(subParts || 'Personal Archive')}</div>
              </div>

              <div class="anime-state-switch" role="group" aria-label="Change watch status">
                <button type="button" class="state-seg-btn ${a.status === 'planned' ? 'is-active' : ''}" data-set-status="planned" data-id="${escapeHtml(a.id)}">To Watch</button>
                <button type="button" class="state-seg-btn ${a.status === 'watching' ? 'is-active' : ''}" data-set-status="watching" data-id="${escapeHtml(a.id)}">Watching</button>
                <button type="button" class="state-seg-btn ${a.status === 'watched' ? 'is-active' : ''}" data-set-status="watched" data-id="${escapeHtml(a.id)}">Watched</button>
              </div>
            </div>
          </article>
        `;
      })
      .join('');
  }

  container.innerHTML = `
    <section class="anime-view" aria-label="Anime Vault">
      <div class="workspace-head">
        <div class="workspace-title-block">
          <h1>Anime Vault</h1>
          <p class="workspace-subtitle">
            <span class="tabular">${counts.watching}</span> watching · <span class="tabular">${counts.watched}</span> watched · <span class="tabular">${counts.planned}</span> queued
          </p>
        </div>
        <div class="workspace-actions">
          <button type="button" class="btn btn-primary magnetic" id="btn-add-anime">
            ${icon('plus')} Add Anime
          </button>
        </div>
      </div>

      ${
        allAnime.length
          ? `
        <div class="anime-toolbar glass-surface">
          <div class="status-tabs" role="tablist" aria-label="Filter by watch status">
            ${tabsHtml}
          </div>
          <div class="anime-filter-controls">
            <div class="search-wrap">
              ${icon('search')}
              <input
                type="search"
                class="glass-input"
                id="anime-local-search"
                placeholder="Filter your vault..."
                value="${escapeHtml(filterState.query)}"
                aria-label="Filter your anime list"
              />
            </div>
            <select class="glass-select sort-select" id="anime-sort" aria-label="Sort anime">
              <option value="updated" ${filterState.sort === 'updated' ? 'selected' : ''}>Recent</option>
              <option value="score" ${filterState.sort === 'score' ? 'selected' : ''}>Top Rated</option>
              <option value="title" ${filterState.sort === 'title' ? 'selected' : ''}>Title A–Z</option>
            </select>
          </div>
        </div>`
          : ''
      }

      <div class="anime-grid">
        ${gridHtml}
      </div>
    </section>
  `;

  // Choreographed GSAP entrance
  if (animateEntrance && window.gsap && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const cards = container.querySelectorAll('.anime-card, .vault-empty-sanctuary');
    if (cards.length) {
      window.gsap.fromTo(
        cards,
        { autoAlpha: 0, y: 20, scale: 0.975 },
        { autoAlpha: 1, y: 0, scale: 1, duration: 0.62, stagger: 0.055, ease: 'power3.out', clearProps: 'transform' }
      );
    }
  }

  // Wire buttons
  container.querySelector('#btn-add-anime')?.addEventListener('click', () => openAddAnimeModal(() => renderAnimeSpace(container, null, true)));
  container.querySelector('#btn-empty-add')?.addEventListener('click', () => openAddAnimeModal(() => renderAnimeSpace(container, null, true)));
  container.querySelector('#btn-empty-manual')?.addEventListener('click', () => openAddAnimeModal(() => renderAnimeSpace(container, null, true)));

  // Inline Empty State Live Search (AniList -> Kitsu -> Jikan)
  const emptyInput = container.querySelector('#empty-jikan-input');
  const emptyBtn = container.querySelector('#empty-jikan-btn');
  const emptyResults = container.querySelector('#empty-jikan-results');

  async function runEmptySearch() {
    const q = emptyInput?.value.trim();
    if (!q || !emptyResults) return;
    emptyResults.innerHTML = `<div style="font-size:12px;font-family:var(--font-mono);color:var(--ink-muted);padding:10px 4px;text-align:center;letter-spacing:0.06em;">QUERYING ARCHIVE...</div>`;
    try {
      const hits = await searchLiveAnime(q, 5);
      if (!hits.length) {
        emptyResults.innerHTML = `<div style="font-size:13px;color:var(--ink-muted);padding:8px 4px;text-align:center;">No matches found — try another title or add manually.</div>`;
        return;
      }
      emptyResults.innerHTML = hits
        .map(
          (item, idx) => `
            <div class="jikan-item">
              <img class="jikan-thumb" src="${escapeHtml(item.thumb || item.poster)}" alt="" loading="lazy" />
              <div class="jikan-info">
                <div class="jikan-title">${escapeHtml(item.title)}</div>
                <div class="jikan-meta">${item.year || '—'} · Score ${item.score ?? 'N/A'}${item.genres ? ` · ${escapeHtml(item.genres)}` : ''}</div>
              </div>
              <button type="button" class="btn btn-glass btn-sm" data-quick-add="${idx}" data-add-status="watching">Watching</button>
              <button type="button" class="btn btn-primary btn-sm" data-quick-add="${idx}" data-add-status="planned">+ Watchlist</button>
            </div>
          `
        )
        .join('');

      if (window.gsap && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        window.gsap.fromTo(
          emptyResults.querySelectorAll('.jikan-item'),
          { autoAlpha: 0, y: 10 },
          { autoAlpha: 1, y: 0, duration: 0.36, stagger: 0.045, ease: 'power3.out' }
        );
      }

      emptyResults.querySelectorAll('[data-quick-add]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const hit = hits[Number(btn.getAttribute('data-quick-add'))];
          const st = btn.getAttribute('data-add-status') || 'planned';
          if (!hit) return;
          updateState((s) => {
            s.anime.unshift({
              id: uid('ani'),
              title: hit.title,
              status: st,
              score: hit.score,
              genres: hit.genres,
              year: hit.year,
              poster: hit.poster,
              notes: '',
              updatedAt: Date.now(),
            });
          });
          showToast(`Archived "${hit.title}" (${STATUS_LABELS[st]})`, 'success');
          renderAnimeSpace(container, null, true);
        });
      });
    } catch {
      emptyResults.innerHTML = `<div style="font-size:13px;color:var(--ink-secondary);padding:8px 4px;text-align:center;">Network offline or catalog unreachable — use "Or add manually" below.</div>`;
    }
  }

  emptyBtn?.addEventListener('click', runEmptySearch);
  emptyInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      runEmptySearch();
    }
  });

  // Status filter tabs
  container.querySelectorAll('[data-status-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      filterState.status = btn.getAttribute('data-status-filter');
      renderAnimeSpace(container, null, true);
    });
  });

  // Search filter
  const searchInput = container.querySelector('#anime-local-search');
  searchInput?.addEventListener('input', (e) => {
    filterState.query = e.target.value;
    const pos = e.target.selectionStart;
    renderAnimeSpace(container, null, false);
    const nextInput = container.querySelector('#anime-local-search');
    if (nextInput) {
      nextInput.focus();
      nextInput.setSelectionRange(pos, pos);
    }
  });

  container.querySelector('#anime-sort')?.addEventListener('change', (e) => {
    filterState.sort = e.target.value;
    renderAnimeSpace(container, null, true);
  });

  // One-click 3-state toggle on each poster card
  container.querySelectorAll('[data-set-status]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-id');
      const nextStatus = btn.getAttribute('data-set-status');
      let title = '';
      updateState((s) => {
        const item = s.anime.find((x) => x.id === id);
        if (!item || item.status === nextStatus) return;
        item.status = nextStatus;
        item.updatedAt = Date.now();
        title = item.title;
      });
      if (title) {
        const tone = nextStatus === 'watched' ? 'success' : nextStatus === 'watching' ? 'info' : 'amber';
        showToast(`${title} → ${STATUS_LABELS[nextStatus]}`, tone);
        renderAnimeSpace(container, null, false);
      }
    });
  });

  // Open detail modal on poster click
  container.querySelectorAll('[data-open-detail]').forEach((el) => {
    el.addEventListener('click', () => {
      const id = el.getAttribute('data-open-detail');
      openDetailModal(id, () => renderAnimeSpace(container, null, false));
    });
  });
}

/* --------------------------------------------------------------------------
   Add Anime Modal (3-Tier Live Search + Manual Entry — Zero Episode Fields)
   -------------------------------------------------------------------------- */
function openAddAnimeModal(onSaved) {
  const modalRoot = document.getElementById('modal-root');
  if (!modalRoot) return;

  modalRoot.hidden = false;
  modalRoot.innerHTML = `
    <div class="modal-panel" role="dialog" aria-modal="true" aria-labelledby="add-anime-heading">
      <div class="modal-head">
        <h2 id="add-anime-heading">Add to Anime Vault</h2>
        <button type="button" class="btn btn-glass btn-icon" data-close-modal aria-label="Close modal">${icon('close')}</button>
      </div>
      <div class="modal-body">
        <div class="field-group">
          <label class="field-label" for="jikan-query">Search Live Catalog (auto-fills cover & rating)</label>
          <div class="jikan-search-row">
            <input type="text" id="jikan-query" class="glass-input" placeholder="e.g. Date A Live, Monster, Frieren..." />
            <button type="button" class="btn btn-glass" id="btn-jikan-search">Search</button>
          </div>
        </div>
        <div id="jikan-results" class="jikan-results"></div>

        <form id="manual-anime-form" class="modal-body" style="gap: 12px; padding-top: 8px; border-top: 1px solid var(--divider);">
          <div class="field-group">
            <label class="field-label" for="ani-title">Title *</label>
            <input type="text" id="ani-title" class="glass-input" required placeholder="Anime title" />
          </div>
          <div class="form-grid-2">
            <div class="field-group">
              <label class="field-label" for="ani-status">Status</label>
              <select id="ani-status" class="glass-select">
                <option value="planned" selected>To Watch</option>
                <option value="watching">Watching</option>
                <option value="watched">Watched</option>
              </select>
            </div>
            <div class="field-group">
              <label class="field-label" for="ani-score">Score (0–10)</label>
              <input type="number" id="ani-score" class="glass-input tabular" min="0" max="10" step="0.1" placeholder="8.5" />
            </div>
          </div>
          <div class="form-grid-2">
            <div class="field-group">
              <label class="field-label" for="ani-genres">Genres</label>
              <input type="text" id="ani-genres" class="glass-input" placeholder="Action · Sci-Fi" />
            </div>
            <div class="field-group">
              <label class="field-label" for="ani-year">Year</label>
              <input type="number" id="ani-year" class="glass-input tabular" placeholder="2025" />
            </div>
          </div>
          <div class="field-group">
            <label class="field-label" for="ani-poster">Poster Image URL (optional)</label>
            <input type="url" id="ani-poster" class="glass-input" placeholder="https://..." />
          </div>
          <div class="field-group">
            <label class="field-label" for="ani-notes">Personal Notes</label>
            <textarea id="ani-notes" class="glass-textarea" placeholder="Why it's on your list, favorite OST, or thoughts..."></textarea>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-glass" data-close-modal>Cancel</button>
            <button type="submit" class="btn btn-primary">Save to Vault</button>
          </div>
        </form>
      </div>
    </div>
  `;

  if (window.gsap && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    window.gsap.fromTo(
      modalRoot.querySelector('.modal-panel'),
      { autoAlpha: 0, y: 20, scale: 0.97 },
      { autoAlpha: 1, y: 0, scale: 1, duration: 0.38, ease: 'power3.out' }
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

  const queryEl = modalRoot.querySelector('#jikan-query');
  const resultsEl = modalRoot.querySelector('#jikan-results');
  const searchBtn = modalRoot.querySelector('#btn-jikan-search');

  async function runModalSearch() {
    const q = queryEl.value.trim();
    if (!q) return;
    resultsEl.innerHTML = `<div style="font-size:12px;font-family:var(--font-mono);color:var(--ink-muted);padding:8px 4px;letter-spacing:0.06em;">QUERYING ARCHIVE...</div>`;
    try {
      const hits = await searchLiveAnime(q, 6);
      if (!hits.length) {
        resultsEl.innerHTML = `<div style="font-size:13px;color:var(--ink-muted);padding:8px 4px;">No matches found. You can enter details manually below.</div>`;
        return;
      }
      resultsEl.innerHTML = hits
        .map(
          (item, idx) => `
            <button type="button" class="jikan-item" data-hit-idx="${idx}">
              <img class="jikan-thumb" src="${escapeHtml(item.thumb || item.poster)}" alt="" loading="lazy" />
              <div class="jikan-info">
                <div class="jikan-title">${escapeHtml(item.title)}</div>
                <div class="jikan-meta">${item.year || '—'} · Score ${item.score ?? 'N/A'} · ${escapeHtml(item.source)}</div>
              </div>
              <span class="btn btn-glass btn-sm">Fill</span>
            </button>
          `
        )
        .join('');

      resultsEl.querySelectorAll('[data-hit-idx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const hit = hits[Number(btn.getAttribute('data-hit-idx'))];
          if (!hit) return;
          modalRoot.querySelector('#ani-title').value = hit.title || '';
          modalRoot.querySelector('#ani-score').value = hit.score ?? '';
          modalRoot.querySelector('#ani-year').value = hit.year ?? '';
          modalRoot.querySelector('#ani-genres').value = hit.genres || '';
          modalRoot.querySelector('#ani-poster').value = hit.poster || '';
          showToast(`Autofilled from ${hit.source}`, 'success');
        });
      });
    } catch {
      resultsEl.innerHTML = `<div style="font-size:13px;color:var(--ink-secondary);padding:8px 4px;">Network offline or catalog unreachable — fill in manually below.</div>`;
    }
  }

  searchBtn.addEventListener('click', runModalSearch);
  queryEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      runModalSearch();
    }
  });

  modalRoot.querySelector('#manual-anime-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const title = modalRoot.querySelector('#ani-title').value.trim();
    if (!title) return;

    const status = modalRoot.querySelector('#ani-status').value;
    const scoreRaw = modalRoot.querySelector('#ani-score').value;
    const score = scoreRaw !== '' ? Math.min(10, Math.max(0, Number(scoreRaw))) : null;

    updateState((s) => {
      s.anime.unshift({
        id: uid('ani'),
        title,
        status,
        score,
        genres: modalRoot.querySelector('#ani-genres').value.trim(),
        year: Number(modalRoot.querySelector('#ani-year').value) || null,
        poster: modalRoot.querySelector('#ani-poster').value.trim(),
        notes: modalRoot.querySelector('#ani-notes').value.trim(),
        updatedAt: Date.now(),
      });
    });

    showToast(`Archived "${title}"`, 'success');
    close();
    onSaved();
  });

  queryEl.focus();
}

/* --------------------------------------------------------------------------
   Edit / Detail Modal
   -------------------------------------------------------------------------- */
function openDetailModal(id, onUpdated) {
  const modalRoot = document.getElementById('modal-root');
  const item = getState().anime.find((a) => a.id === id);
  if (!modalRoot || !item) return;

  modalRoot.hidden = false;
  modalRoot.innerHTML = `
    <div class="modal-panel" role="dialog" aria-modal="true" aria-labelledby="edit-anime-heading">
      <div class="modal-head">
        <h2 id="edit-anime-heading">${escapeHtml(item.title)}</h2>
        <button type="button" class="btn btn-glass btn-icon" data-close-modal aria-label="Close modal">${icon('close')}</button>
      </div>
      <form id="edit-anime-form" class="modal-body">
        <div class="field-group">
          <label class="field-label" for="ed-title">Title</label>
          <input type="text" id="ed-title" class="glass-input" required value="${escapeHtml(item.title)}" />
        </div>
        <div class="form-grid-2">
          <div class="field-group">
            <label class="field-label" for="ed-status">Status</label>
            <select id="ed-status" class="glass-select">
              ${Object.entries(STATUS_LABELS)
                .map(([val, lbl]) => `<option value="${val}" ${item.status === val ? 'selected' : ''}>${lbl}</option>`)
                .join('')}
            </select>
          </div>
          <div class="field-group">
            <label class="field-label" for="ed-score">Score (0–10)</label>
            <input type="number" id="ed-score" class="glass-input tabular" min="0" max="10" step="0.1" value="${item.score ?? ''}" />
          </div>
        </div>
        <div class="field-group">
          <label class="field-label" for="ed-poster">Poster Image URL</label>
          <input type="url" id="ed-poster" class="glass-input" value="${escapeHtml(item.poster || '')}" />
        </div>
        <div class="field-group">
          <label class="field-label" for="ed-notes">Personal Notes</label>
          <textarea id="ed-notes" class="glass-textarea">${escapeHtml(item.notes || '')}</textarea>
        </div>
        <div class="modal-footer" style="justify-content: space-between;">
          <button type="button" class="btn btn-danger" id="btn-delete-anime">${icon('trash')} Delete</button>
          <div style="display:flex;gap:10px;">
            <button type="button" class="btn btn-glass" data-close-modal>Cancel</button>
            <button type="submit" class="btn btn-primary">Save Changes</button>
          </div>
        </div>
      </form>
    </div>
  `;

  if (window.gsap && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    window.gsap.fromTo(
      modalRoot.querySelector('.modal-panel'),
      { autoAlpha: 0, y: 18, scale: 0.97 },
      { autoAlpha: 1, y: 0, scale: 1, duration: 0.34, ease: 'power3.out' }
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

  modalRoot.querySelector('#btn-delete-anime').addEventListener('click', () => {
    updateState((s) => {
      s.anime = s.anime.filter((a) => a.id !== id);
    });
    showToast(`Removed "${item.title}"`, 'amber');
    close();
    onUpdated();
  });

  modalRoot.querySelector('#edit-anime-form').addEventListener('submit', (e) => {
    e.preventDefault();
    updateState((s) => {
      const target = s.anime.find((a) => a.id === id);
      if (!target) return;
      target.title = modalRoot.querySelector('#ed-title').value.trim() || target.title;
      target.status = modalRoot.querySelector('#ed-status').value;
      const sc = modalRoot.querySelector('#ed-score').value;
      target.score = sc !== '' ? Math.min(10, Math.max(0, Number(sc))) : null;
      target.poster = modalRoot.querySelector('#ed-poster').value.trim();
      target.notes = modalRoot.querySelector('#ed-notes').value.trim();
      target.updatedAt = Date.now();
    });
    showToast('Updated archive entry', 'success');
    close();
    onUpdated();
  });
}
