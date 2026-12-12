/**
 * Dynamic Island Floating Notification Pill
 */

let hideTimer = null;

export function showToast(message, tone = 'info', duration = 2800) {
  const el = document.getElementById('toast-island');
  if (!el) return;

  clearTimeout(hideTimer);
  el.setAttribute('data-tone', tone);
  el.innerHTML = `<span class="toast-dot" aria-hidden="true"></span><span>${escapeHtml(message)}</span>`;
  el.classList.add('is-visible');

  hideTimer = setTimeout(() => {
    el.classList.remove('is-visible');
  }, duration);
}

export function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
