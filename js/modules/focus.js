/**
 * SORA Space 02: Daily Focus
 * Time-blocked daily execution list with overdue awareness, priority filtering,
 * daily routines, and a fullscreen Deep Focus Sanctuary with ambient focus sound.
 */

import { getState, updateState, uid } from '../core/store.js';
import { icon } from '../../assets/icons.js';
import { showToast, escapeHtml } from '../core/toast.js';

const BLOCKS = [
  { id: 'morning', label: 'Morning Block', icon: 'sunrise' },
  { id: 'afternoon', label: 'Afternoon Block', icon: 'sun' },
  { id: 'evening', label: 'Evening Block', icon: 'sunset' },
  { id: 'anytime', label: 'Flexible / Anytime', icon: 'layers' },
];

let focusFilter = 'all';

let sanctuaryState = {
  active: false,
  taskId: null,
  taskTitle: 'Deep Focus Session',
  totalSeconds: 25 * 60,
  remainingSeconds: 25 * 60,
  running: false,
  ambientOn: false,
  intervalId: null,
};

let ambientAudio = { ctx: null, node: null, gain: null };

function stopAmbientNoise() {
  try {
    if (ambientAudio.node) ambientAudio.node.stop();
    if (ambientAudio.ctx) ambientAudio.ctx.close();
  } catch {
    // ignore
  }
  ambientAudio = { ctx: null, node: null, gain: null };
}

function startAmbientNoise() {
  stopAmbientNoise();
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 1.8;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;

    const gain = ctx.createGain();
    gain.gain.value = 0.08;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
    ambientAudio = { ctx, node: noise, gain };
  } catch {
    // Audio optional
  }
}

function isOverdue(task) {
  if (task.done || !task.time) return false;
  const [h, m] = task.time.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return false;
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes() > h * 60 + m;
}

function getNextTask(tasks) {
  const pending = tasks.filter((t) => !t.done);
  if (!pending.length) return null;
  const withTime = pending.filter((t) => t.time).sort((a, b) => a.time.localeCompare(b.time));
  return withTime[0] || pending[0];
}

export function getFocusSummary(state) {
  const tasks = state.tasks || [];
  if (!tasks.length) {
    return {
      primary: 'Clean Slate · 0 Tasks',
      secondary: 'Schedule your first time-blocked task or start Deep Focus',
      pct: 0,
    };
  }
  const doneCount = tasks.filter((t) => t.done).length;
  const pct = Math.round((doneCount / tasks.length) * 100);
  const next = getNextTask(tasks);
  return {
    primary: `${doneCount} / ${tasks.length} Tasks Complete`,
    secondary: next
      ? `Next${next.time ? ` at ${next.time}` : ''}: ${next.title}`
      : 'All tasks cleared for today',
    pct,
  };
}

export function renderFocusSpace(container, _navigate, animateEntrance = true) {
  const state = getState();
  const tasks = state.tasks || [];
  const stats = state.focusStats || { sessionsCompleted: 0, minutesFocused: 0, streakDays: 0 };

  const totalCount = tasks.length;
  const doneCount = tasks.filter((t) => t.done).length;
  const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;
  const nextTask = getNextTask(tasks);

  const visibleTasks = tasks.filter((t) => {
    if (focusFilter === 'essential') return t.priority === 'essential';
    if (focusFilter === 'remaining') return !t.done;
    return true;
  });

  const groupsHtml = BLOCKS.map((block) => {
    const groupTasks = visibleTasks
      .filter((t) => (t.block || 'anytime') === block.id)
      .sort((a, b) => {
        if (a.done !== b.done) return a.done ? 1 : -1;
        return (a.time || '99:99').localeCompare(b.time || '99:99');
      });

    if (!groupTasks.length) return '';

    const doneInGroup = groupTasks.filter((t) => t.done).length;

    return `
      <div class="time-group glass-surface">
        <div class="time-group-head">
          <div class="time-group-title">
            ${icon(block.icon)}
            <span>${block.label}</span>
          </div>
          <span class="time-group-count">${doneInGroup} / ${groupTasks.length}</span>
        </div>
        <div class="task-list">
          ${groupTasks
            .map((t) => {
              const overdue = isOverdue(t);
              return `
                <div class="task-row ${t.done ? 'is-done' : ''} ${overdue ? 'is-overdue' : ''}" data-task-id="${escapeHtml(t.id)}">
                  <button
                    type="button"
                    class="task-check"
                    data-toggle-task="${escapeHtml(t.id)}"
                    aria-label="${t.done ? 'Mark incomplete' : 'Mark complete'}"
                    aria-pressed="${t.done ? 'true' : 'false'}"
                  >
                    ${icon('check')}
                  </button>
                  <div class="task-content">
                    <div class="task-title">${escapeHtml(t.title)}</div>
                    <div class="task-meta-row">
                      ${t.time ? `<span class="task-time-chip">${escapeHtml(t.time)}${overdue ? ' · Overdue' : ''}</span>` : ''}
                      ${t.duration ? `<span class="tabular">${t.duration}m</span>` : ''}
                      <span class="priority-dot" data-priority="${escapeHtml(t.priority || 'normal')}">${escapeHtml(capitalize(t.priority || 'normal'))}</span>
                      ${t.daily ? `<span>Daily routine</span>` : ''}
                    </div>
                  </div>
                  <div class="task-actions">
                    ${
                      !t.done
                        ? `<button type="button" class="btn-focus-launch" data-launch-focus="${escapeHtml(t.id)}">${icon('play')} Focus</button>`
                        : ''
                    }
                    <button type="button" class="btn-task-del" data-delete-task="${escapeHtml(t.id)}" aria-label="Delete task">${icon('trash')}</button>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    `;
  }).join('');

  container.innerHTML = `
    <section class="focus-view" aria-label="Daily Focus">
      <div class="workspace-head">
        <div class="workspace-title-block">
          <h1>Daily Focus</h1>
          <p class="workspace-subtitle">
            Anchor your hours, silence distractions, and finish what matters on time.
          </p>
        </div>
        <div class="workspace-actions">
          <button type="button" class="btn btn-glass" id="btn-new-day" title="Reset daily routines for a fresh morning">
            ${icon('refresh')} Start New Day
          </button>
          <button type="button" class="btn btn-primary magnetic" id="btn-open-sanctuary">
            ${icon('play')} Deep Focus
          </button>
        </div>
      </div>

      <form class="quick-add-bar glass-surface" id="quick-add-form">
        <div class="quick-add-main">
          <input
            type="text"
            class="glass-input"
            id="task-title-input"
            placeholder="What needs to get done on time today?"
            required
            aria-label="New task title"
          />
          <button type="submit" class="btn btn-primary magnetic">${icon('plus')} Add Task</button>
        </div>
        <div class="quick-add-options">
          <input type="time" class="glass-input tabular" id="task-time-input" aria-label="Scheduled time" title="Scheduled time" />
          <select class="glass-select" id="task-duration-input" aria-label="Duration">
            <option value="15">15 min</option>
            <option value="25" selected>25 min</option>
            <option value="45">45 min</option>
            <option value="60">60 min</option>
            <option value="90">90 min</option>
          </select>
          <select class="glass-select" id="task-block-input" aria-label="Time block">
            <option value="morning">Morning</option>
            <option value="afternoon" selected>Afternoon</option>
            <option value="evening">Evening</option>
            <option value="anytime">Anytime</option>
          </select>
          <select class="glass-select" id="task-priority-input" aria-label="Priority">
            <option value="essential">Essential</option>
            <option value="normal" selected>Normal</option>
            <option value="low">Low</option>
          </select>
          <button type="button" class="toggle-chip" id="task-daily-toggle" aria-pressed="false">
            ${icon('refresh').replace('<svg ', '<svg width="13" height="13" ')} Daily Routine
          </button>
        </div>
      </form>

      ${
        totalCount
          ? `
        <div class="focus-filter-bar" role="tablist" aria-label="Filter tasks">
          <button type="button" class="status-tab ${focusFilter === 'all' ? 'is-active' : ''}" data-focus-filter="all">All Tasks <span class="status-count">${totalCount}</span></button>
          <button type="button" class="status-tab ${focusFilter === 'essential' ? 'is-active' : ''}" data-focus-filter="essential">Essential Only <span class="status-count">${tasks.filter((t) => t.priority === 'essential').length}</span></button>
          <button type="button" class="status-tab ${focusFilter === 'remaining' ? 'is-active' : ''}" data-focus-filter="remaining">Remaining <span class="status-count">${totalCount - doneCount}</span></button>
        </div>`
          : ''
      }

      <div class="focus-layout">
        <div class="focus-stream">
          ${
            groupsHtml ||
            `<div class="empty-state glass-surface">
               <h3>Your day is a clean slate.</h3>
               <p>Add 3 essential tasks with exact times above so distractions never steal your momentum.</p>
             </div>`
          }
        </div>

        <aside class="focus-rail" aria-label="Daily progress summary">
          <div class="compass-card glass-surface">
            <div class="compass-top">
              <h2 class="compass-title">Today’s Momentum</h2>
              <span class="compass-ratio">${pct}%</span>
            </div>
            <div class="compass-bar-track" aria-hidden="true">
              <div class="compass-bar-fill" style="width: ${pct}%"></div>
            </div>

            <div class="compass-up-next">
              <span class="up-next-label">Up Next</span>
              <div class="up-next-task">${nextTask ? escapeHtml(nextTask.title) : 'No pending tasks'}</div>
              <div class="up-next-time">${nextTask ? `${nextTask.time ? nextTask.time : 'Flexible'} · ${nextTask.duration || 25} min` : 'Add a task or launch free Deep Focus'}</div>
              ${
                nextTask
                  ? `<button type="button" class="btn btn-glass btn-sm" style="margin-top:8px;align-self:flex-start;" data-launch-focus="${escapeHtml(nextTask.id)}">${icon('play')} Lock In Now</button>`
                  : ''
              }
            </div>

            <div class="compass-meta-grid">
              <div class="compass-stat-cell">
                <div class="compass-stat-val">${stats.sessionsCompleted}</div>
                <div class="compass-stat-lbl">Focus sessions</div>
              </div>
              <div class="compass-stat-cell">
                <div class="compass-stat-val">${stats.minutesFocused}m</div>
                <div class="compass-stat-lbl">Deep work logged</div>
              </div>
              <div class="compass-stat-cell">
                <div class="compass-stat-val">${doneCount}/${totalCount}</div>
                <div class="compass-stat-lbl">Tasks finished</div>
              </div>
              <div class="compass-stat-cell">
                <div class="compass-stat-val">${stats.streakDays}d</div>
                <div class="compass-stat-lbl">Current streak</div>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </section>
  `;

  if (animateEntrance && window.gsap && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    window.gsap.fromTo(
      container.querySelectorAll('.quick-add-bar, .time-group, .empty-state, .compass-card'),
      { autoAlpha: 0, y: 20 },
      { autoAlpha: 1, y: 0, duration: 0.5, stagger: 0.06, ease: 'power4.out', clearProps: 'transform' }
    );
  }

  container.querySelectorAll('[data-focus-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      focusFilter = btn.getAttribute('data-focus-filter');
      renderFocusSpace(container, null, false);
    });
  });

  const dailyBtn = container.querySelector('#task-daily-toggle');
  dailyBtn?.addEventListener('click', () => {
    const isOn = dailyBtn.classList.toggle('is-on');
    dailyBtn.setAttribute('aria-pressed', String(isOn));
  });

  const timeInput = container.querySelector('#task-time-input');
  const blockInput = container.querySelector('#task-block-input');
  timeInput?.addEventListener('change', () => {
    if (!timeInput.value) return;
    const hour = Number(timeInput.value.split(':')[0]);
    if (hour < 12) blockInput.value = 'morning';
    else if (hour < 18) blockInput.value = 'afternoon';
    else blockInput.value = 'evening';
  });

  container.querySelector('#quick-add-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const titleEl = container.querySelector('#task-title-input');
    const title = titleEl.value.trim();
    if (!title) return;

    updateState((s) => {
      s.tasks.push({
        id: uid('tsk'),
        title,
        time: timeInput.value || '',
        duration: Number(container.querySelector('#task-duration-input').value) || 25,
        block: blockInput.value || 'anytime',
        priority: container.querySelector('#task-priority-input').value || 'normal',
        daily: dailyBtn.classList.contains('is-on'),
        done: false,
        createdAt: Date.now(),
      });
    });

    showToast('Task scheduled', 'success');
    renderFocusSpace(container, null, false);
  });

  container.querySelectorAll('[data-toggle-task]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-toggle-task');
      let completedNow = false;
      updateState((s) => {
        const task = s.tasks.find((t) => t.id === id);
        if (!task) return;
        task.done = !task.done;
        completedNow = task.done;
      });
      if (completedNow) showToast('Task completed — momentum up', 'success');
      renderFocusSpace(container, null, false);
    });
  });

  container.querySelectorAll('[data-delete-task]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-delete-task');
      updateState((s) => {
        s.tasks = s.tasks.filter((t) => t.id !== id);
      });
      showToast('Task removed', 'amber');
      renderFocusSpace(container, null, false);
    });
  });

  container.querySelector('#btn-new-day')?.addEventListener('click', () => {
    updateState((s) => {
      const anyDone = s.tasks.some((t) => t.done);
      s.tasks = s.tasks
        .filter((t) => t.daily || !t.done)
        .map((t) => (t.daily ? { ...t, done: false } : t));
      if (anyDone) {
        s.focusStats.streakDays = (s.focusStats.streakDays || 0) + 1;
      }
      s.focusStats.lastActiveDate = new Date().toISOString().slice(0, 10);
    });
    showToast('Fresh day started — daily routines reset', 'success');
    renderFocusSpace(container, null, false);
  });

  container.querySelector('#btn-open-sanctuary')?.addEventListener('click', () => {
    openSanctuary(nextTask, () => renderFocusSpace(container, null, false));
  });

  container.querySelectorAll('[data-launch-focus]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-launch-focus');
      const task = getState().tasks.find((t) => t.id === id);
      openSanctuary(task || null, () => renderFocusSpace(container, null, false));
    });
  });
}

function playSoftChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(528, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(660, ctx.currentTime + 0.6);
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.2);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 1.25);
  } catch {
    // optional
  }
}

function formatTimer(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function openSanctuary(task, onExitRefresh) {
  const root = document.getElementById('focus-sanctuary');
  if (!root) return;

  clearInterval(sanctuaryState.intervalId);
  stopAmbientNoise();
  const mins = task?.duration && [15, 25, 45, 60].includes(task.duration) ? task.duration : 25;

  sanctuaryState = {
    active: true,
    taskId: task?.id || null,
    taskTitle: task?.title || 'Uninterrupted Deep Focus',
    totalSeconds: mins * 60,
    remainingSeconds: mins * 60,
    running: false,
    ambientOn: false,
    intervalId: null,
  };

  const radius = 104;
  const circumference = 2 * Math.PI * radius;

  function renderSanctuaryUI(animate = false) {
    const progress = sanctuaryState.totalSeconds > 0
      ? (sanctuaryState.totalSeconds - sanctuaryState.remainingSeconds) / sanctuaryState.totalSeconds
      : 0;
    const dashOffset = circumference * (1 - progress);

    root.hidden = false;
    root.innerHTML = `
      <div class="sanctuary-card glass-surface atelier-corners ${sanctuaryState.running ? 'is-running' : ''}" role="dialog" aria-modal="true" aria-label="Deep Focus Sanctuary">
        <div class="portal-rim-sweep" aria-hidden="true"></div>
        <div class="sanctuary-aura" aria-hidden="true"></div>
        <span class="empty-archive-kicker">CHRONOMETER // DEEP FOCUS</span>
        <div class="sanctuary-task-name">${escapeHtml(sanctuaryState.taskTitle)}</div>

        <div class="sanctuary-ring-wrap">
          <svg class="sanctuary-ring-svg" viewBox="0 0 232 232" aria-hidden="true">
            ${Array.from({ length: 60 }, (_, i) => {
              const maj = i % 5 === 0;
              return `<line x1="116" y1="${maj ? 16 : 19}" x2="116" y2="${maj ? 26 : 24}" stroke="currentColor" stroke-width="${maj ? 1.4 : 0.7}" opacity="${maj ? 0.50 : 0.18}" transform="rotate(${i * 6} 116 116)" />`;
            }).join('')}
            <circle class="sanctuary-ring-bg" cx="116" cy="116" r="${radius}" />
            <circle
              class="sanctuary-ring-fg"
              id="sanctuary-ring-fg"
              cx="116"
              cy="116"
              r="${radius}"
              stroke-dasharray="${circumference}"
              stroke-dashoffset="${dashOffset}"
            />
          </svg>
          <div class="sanctuary-timer-text">
            <div class="sanctuary-digits" id="sanctuary-digits">${formatTimer(sanctuaryState.remainingSeconds)}</div>
            <div class="sanctuary-phase" id="sanctuary-phase">${sanctuaryState.running ? 'Distractions silenced' : 'Ready when you are'}</div>
          </div>
        </div>

        <div class="sanctuary-presets">
          ${[15, 25, 45, 60]
            .map(
              (m) => `
                <button type="button" class="preset-btn ${sanctuaryState.totalSeconds === m * 60 ? 'is-active' : ''}" data-preset-min="${m}">
                  ${m}m
                </button>
              `
            )
            .join('')}
          <button type="button" class="preset-btn ${sanctuaryState.ambientOn ? 'is-active' : ''}" id="btn-ambient-sound">
            ${sanctuaryState.ambientOn ? 'Sound: Rain On' : 'Sound: Off'}
          </button>
        </div>

        <div class="sanctuary-controls">
          <button type="button" class="btn btn-primary" id="btn-sanctuary-toggle">
            ${sanctuaryState.running ? `${icon('pause')} Pause` : `${icon('play')} Start Focus`}
          </button>
          ${
            sanctuaryState.taskId
              ? `<button type="button" class="btn btn-glass" id="btn-sanctuary-complete">${icon('check')} Complete Task</button>`
              : ''
          }
          <button type="button" class="btn btn-glass" id="btn-sanctuary-exit">Exit</button>
        </div>
      </div>
    `;

    if (animate && window.gsap && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      window.gsap.fromTo(
        root.querySelector('.sanctuary-card'),
        { autoAlpha: 0, scale: 0.92, y: 20 },
        { autoAlpha: 1, scale: 1, y: 0, duration: 0.45, ease: 'power4.out' }
      );
    }

    root.querySelector('#btn-ambient-sound')?.addEventListener('click', () => {
      sanctuaryState.ambientOn = !sanctuaryState.ambientOn;
      if (sanctuaryState.ambientOn) startAmbientNoise();
      else stopAmbientNoise();
      renderSanctuaryUI(false);
    });

    root.querySelectorAll('[data-preset-min]').forEach((btn) => {
      btn.addEventListener('click', () => {
        clearInterval(sanctuaryState.intervalId);
        const m = Number(btn.getAttribute('data-preset-min'));
        sanctuaryState.running = false;
        sanctuaryState.totalSeconds = m * 60;
        sanctuaryState.remainingSeconds = m * 60;
        renderSanctuaryUI(false);
      });
    });

    root.querySelector('#btn-sanctuary-toggle').addEventListener('click', () => {
      if (sanctuaryState.running) {
        clearInterval(sanctuaryState.intervalId);
        sanctuaryState.running = false;
        renderSanctuaryUI(false);
      } else {
        sanctuaryState.running = true;
        renderSanctuaryUI(false);
        sanctuaryState.intervalId = setInterval(() => {
          sanctuaryState.remainingSeconds = Math.max(0, sanctuaryState.remainingSeconds - 1);
          const digitsEl = root.querySelector('#sanctuary-digits');
          const ringEl = root.querySelector('#sanctuary-ring-fg');
          if (digitsEl) digitsEl.textContent = formatTimer(sanctuaryState.remainingSeconds);
          if (ringEl) {
            const prog = (sanctuaryState.totalSeconds - sanctuaryState.remainingSeconds) / sanctuaryState.totalSeconds;
            ringEl.setAttribute('stroke-dashoffset', String(circumference * (1 - prog)));
          }
          if (sanctuaryState.remainingSeconds <= 0) {
            clearInterval(sanctuaryState.intervalId);
            sanctuaryState.running = false;
            stopAmbientNoise();
            sanctuaryState.ambientOn = false;
            playSoftChime();
            const earnedMin = Math.round(sanctuaryState.totalSeconds / 60);
            updateState((s) => {
              s.focusStats.sessionsCompleted += 1;
              s.focusStats.minutesFocused += earnedMin;
            });
            showToast(`Session complete! +${earnedMin}m deep work logged`, 'success', 4000);
            renderSanctuaryUI(false);
          }
        }, 1000);
      }
    });

    root.querySelector('#btn-sanctuary-complete')?.addEventListener('click', () => {
      const elapsedMin = Math.max(1, Math.round((sanctuaryState.totalSeconds - sanctuaryState.remainingSeconds) / 60));
      updateState((s) => {
        const target = s.tasks.find((t) => t.id === sanctuaryState.taskId);
        if (target) target.done = true;
        if (sanctuaryState.remainingSeconds < sanctuaryState.totalSeconds) {
          s.focusStats.sessionsCompleted += 1;
          s.focusStats.minutesFocused += elapsedMin;
        }
      });
      closeSanctuary();
      showToast('Task completed in Focus Mode', 'success');
      onExitRefresh();
    });

    root.querySelector('#btn-sanctuary-exit').addEventListener('click', () => {
      closeSanctuary();
      onExitRefresh();
    });
  }

  function closeSanctuary() {
    clearInterval(sanctuaryState.intervalId);
    stopAmbientNoise();
    sanctuaryState.active = false;
    sanctuaryState.running = false;
    sanctuaryState.ambientOn = false;
    root.hidden = true;
    root.innerHTML = '';
  }

  renderSanctuaryUI(true);
}

function capitalize(str = '') {
  return str.charAt(0).toUpperCase() + str.slice(1);
}
