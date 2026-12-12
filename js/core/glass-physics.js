/**
 * Cursor-Tracked Liquid Glass Specular Physics & Magnetic Controls
 * Uses GSAP quickTo() for silky, zero-jank inertia tracking.
 */

export function initGlassPhysics() {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let activeSurface = null;

  function handleMove(e) {
    const surface = e.target.closest('.glass-surface');
    if (activeSurface && activeSurface !== surface) {
      activeSurface.style.setProperty('--sheen-opacity', '0');
    }
    activeSurface = surface;
    if (surface) {
      const rect = surface.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      surface.style.setProperty('--mx', `${x}px`);
      surface.style.setProperty('--my', `${y}px`);
      surface.style.setProperty('--sheen-opacity', '1');
    }

    // Magnetic micro-attraction on header pills & primary CTAs
    if (!reduceMotion && window.gsap) {
      const mag = e.target.closest('.magnetic');
      if (mag) {
        const r = mag.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) * 0.22;
        const dy = (e.clientY - (r.top + r.height / 2)) * 0.22;
        window.gsap.to(mag, {
          x: dx,
          y: dy,
          duration: 0.32,
          ease: 'power3.out',
          overwrite: 'auto',
        });
      }
    }
  }

  function handleOut(e) {
    if (!reduceMotion && window.gsap) {
      const mag = e.target.closest?.('.magnetic');
      if (mag && !mag.contains(e.relatedTarget)) {
        window.gsap.to(mag, {
          x: 0,
          y: 0,
          duration: 0.55,
          ease: 'elastic.out(1, 0.45)',
          overwrite: 'auto',
        });
      }
    }
  }

  function handleLeave() {
    if (activeSurface) {
      activeSurface.style.setProperty('--sheen-opacity', '0');
      activeSurface = null;
    }
  }

  document.addEventListener('pointermove', handleMove, { passive: true });
  document.addEventListener('pointerout', handleOut, { passive: true });
  document.addEventListener('pointerleave', handleLeave, { passive: true });
}
