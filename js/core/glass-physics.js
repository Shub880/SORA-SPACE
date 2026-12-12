/**
 * SORA Precision Glass Physics
 * Cursor-tracked metallic sheen, restrained 3D sapphire-crystal tilt parallax,
 * and weighted magnetic micro-attraction via GSAP.
 */

export function initGlassPhysics() {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let activeSurface = null;
  let activeTilt = null;

  function resetTilt(el) {
    if (!el || !window.gsap) return;
    window.gsap.to(el, {
      rotateX: 0,
      rotateY: 0,
      duration: 0.65,
      ease: 'power3.out',
      overwrite: 'auto',
    });
  }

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

    if (reduceMotion || !window.gsap) return;

    // Restrained horological 3D tilt on portal & poster slabs
    const tiltTarget = e.target.closest('.portal-card, .anime-card');
    if (activeTilt && activeTilt !== tiltTarget) {
      resetTilt(activeTilt);
    }
    activeTilt = tiltTarget;
    if (tiltTarget) {
      const r = tiltTarget.getBoundingClientRect();
      const nx = (e.clientX - r.left) / Math.max(r.width, 1) - 0.5;
      const ny = (e.clientY - r.top) / Math.max(r.height, 1) - 0.5;
      window.gsap.to(tiltTarget, {
        transformPerspective: 1100,
        rotateY: nx * 4.4,
        rotateX: -ny * 4.4,
        duration: 0.42,
        ease: 'power2.out',
        overwrite: 'auto',
      });
    }

    // Weighted magnetic micro-attraction on header pills & primary CTAs
    const mag = e.target.closest('.magnetic');
    if (mag) {
      const r = mag.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) * 0.18;
      const dy = (e.clientY - (r.top + r.height / 2)) * 0.18;
      window.gsap.to(mag, {
        x: dx,
        y: dy,
        duration: 0.34,
        ease: 'power3.out',
        overwrite: 'auto',
      });
    }
  }

  function handleOut(e) {
    if (reduceMotion || !window.gsap) return;
    const mag = e.target.closest?.('.magnetic');
    if (mag && !mag.contains(e.relatedTarget)) {
      window.gsap.to(mag, {
        x: 0,
        y: 0,
        duration: 0.58,
        ease: 'power3.out',
        overwrite: 'auto',
      });
    }
    const tiltTarget = e.target.closest?.('.portal-card, .anime-card');
    if (tiltTarget && !tiltTarget.contains(e.relatedTarget)) {
      resetTilt(tiltTarget);
      if (activeTilt === tiltTarget) activeTilt = null;
    }
  }

  function handleLeave() {
    if (activeSurface) {
      activeSurface.style.setProperty('--sheen-opacity', '0');
      activeSurface = null;
    }
    if (activeTilt) {
      resetTilt(activeTilt);
      activeTilt = null;
    }
  }

  document.addEventListener('pointermove', handleMove, { passive: true });
  document.addEventListener('pointerout', handleOut, { passive: true });
  document.addEventListener('pointerleave', handleLeave, { passive: true });
}
