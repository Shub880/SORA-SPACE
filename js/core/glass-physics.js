/**
 * Cursor-Tracked Liquid Glass Specular Physics
 * Glides optical highlight sheen smoothly across interactive glass surfaces.
 */

export function initGlassPhysics() {
  let activeSurface = null;

  function handleMove(e) {
    const surface = e.target.closest('.glass-surface');
    if (activeSurface && activeSurface !== surface) {
      activeSurface.style.setProperty('--sheen-opacity', '0');
    }
    activeSurface = surface;
    if (!surface) return;

    const rect = surface.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    surface.style.setProperty('--mx', `${x}px`);
    surface.style.setProperty('--my', `${y}px`);
    surface.style.setProperty('--sheen-opacity', '1');
  }

  function handleLeave() {
    if (activeSurface) {
      activeSurface.style.setProperty('--sheen-opacity', '0');
      activeSurface = null;
    }
  }

  document.addEventListener('pointermove', handleMove, { passive: true });
  document.addEventListener('pointerleave', handleLeave, { passive: true });
}
