/**
 * Hardware-Accelerated Optical Fluid Backdrop
 * Creates rich, slow-moving atmospheric light caustics behind the Liquid Glass
 * so backdrop-filter blur and saturation have real luminous depth to refract.
 */

const PALETTES = {
  obsidian: {
    base: '#05070C',
    orbs: [
      { x: 0.18, y: 0.22, r: 0.44, color: [38, 124, 232], alpha: 0.26, vx: 0.00018, vy: 0.00012 },
      { x: 0.82, y: 0.26, r: 0.40, color: [224, 146, 54], alpha: 0.20, vx: -0.00015, vy: 0.00016 },
      { x: 0.52, y: 0.84, r: 0.48, color: [24, 96, 178], alpha: 0.22, vx: 0.00011, vy: -0.00014 },
      { x: 0.76, y: 0.74, r: 0.34, color: [72, 180, 176], alpha: 0.14, vx: -0.00013, vy: -0.00010 },
    ],
  },
  glacier: {
    base: '#EBF1F8',
    orbs: [
      { x: 0.20, y: 0.20, r: 0.48, color: [110, 185, 255], alpha: 0.38, vx: 0.00016, vy: 0.00012 },
      { x: 0.84, y: 0.25, r: 0.42, color: [255, 200, 128], alpha: 0.36, vx: -0.00014, vy: 0.00015 },
      { x: 0.50, y: 0.85, r: 0.50, color: [148, 214, 240], alpha: 0.32, vx: 0.00010, vy: -0.00012 },
      { x: 0.78, y: 0.76, r: 0.36, color: [165, 232, 210], alpha: 0.26, vx: -0.00012, vy: -0.00009 },
    ],
  },
};

export function initAmbientBackdrop(canvas) {
  if (!canvas) return () => {};
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let theme = document.documentElement.getAttribute('data-theme') || 'obsidian';
  let orbs = structuredClone(PALETTES[theme].orbs);
  let pointer = { x: 0.5, y: 0.4, tx: 0.5, ty: 0.4 };
  let rafId = null;
  let width = 0;
  let height = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (reduceMotion) drawFrame();
  }

  function onPointerMove(e) {
    pointer.tx = e.clientX / Math.max(width, 1);
    pointer.ty = e.clientY / Math.max(height, 1);
  }

  function drawFrame() {
    const pal = PALETTES[theme] || PALETTES.obsidian;
    ctx.fillStyle = pal.base;
    ctx.fillRect(0, 0, width, height);

    pointer.x += (pointer.tx - pointer.x) * 0.035;
    pointer.y += (pointer.ty - pointer.y) * 0.035;

    const minDim = Math.max(width, height);

    for (let i = 0; i < orbs.length; i++) {
      const o = orbs[i];
      if (!reduceMotion) {
        o.x += o.vx;
        o.y += o.vy;
        if (o.x < 0.05 || o.x > 0.95) o.vx *= -1;
        if (o.y < 0.05 || o.y > 0.95) o.vy *= -1;
      }

      // Subtle parallax attraction toward pointer
      const px = (o.x + (pointer.x - 0.5) * 0.06 * (i % 2 === 0 ? 1 : -1)) * width;
      const py = (o.y + (pointer.y - 0.5) * 0.06 * (i % 2 === 0 ? 1 : -1)) * height;
      const rad = o.r * minDim;

      const grad = ctx.createRadialGradient(px, py, 0, px, py, rad);
      const [r, g, b] = o.color;
      grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${o.alpha})`);
      grad.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, ${o.alpha * 0.42})`);
      grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function loop() {
    drawFrame();
    rafId = requestAnimationFrame(loop);
  }

  // Watch theme switches
  const observer = new MutationObserver(() => {
    const next = document.documentElement.getAttribute('data-theme') || 'obsidian';
    if (next !== theme) {
      theme = next;
      orbs = structuredClone((PALETTES[theme] || PALETTES.obsidian).orbs);
      drawFrame();
    }
  });
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('pointermove', onPointerMove, { passive: true });

  resize();
  if (reduceMotion) {
    drawFrame();
  } else {
    loop();
  }

  return () => {
    cancelAnimationFrame(rafId);
    observer.disconnect();
    window.removeEventListener('resize', resize);
    window.removeEventListener('pointermove', onPointerMove);
  };
}
