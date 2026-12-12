/**
 * SORA WebGL2 GLSL ES 3.00 Liquid Caustic & Silk Refraction Backdrop
 * Renders domain-warped FBM liquid light ribbons with razor-sharp obsidian
 * depth, sapphire/amber optical filaments, and pointer-reactive refraction.
 * Automatically falls back to hardware-accelerated Canvas 2D if WebGL2 is unavailable.
 */

const VERT_SRC = `#version 300 es
precision highp float;
const vec2 POS[3] = vec2[3](
  vec2(-1.0, -1.0),
  vec2( 3.0, -1.0),
  vec2(-1.0,  3.0)
);
out vec2 vUv;
void main() {
  vec2 p = POS[gl_VertexID];
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

const FRAG_SRC = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform vec2 uRes;
uniform float uTime;
uniform vec2 uMouse;
uniform float uLightMode; // 0.0 = Obsidian Dark, 1.0 = Glacier Light

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = rot * p * 2.02 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = vUv;
  float aspect = uRes.x / max(uRes.y, 1.0);
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  vec2 m = (uMouse - 0.5) * vec2(aspect, 1.0);

  float t = uTime * 0.14;

  // Pointer optical gravitational warp
  vec2 dM = p - m;
  float mDist = length(dM);
  p += normalize(dM + 0.0001) * (0.065 * exp(-mDist * 2.4));

  // Two-stage domain-warped liquid currents
  vec2 q = vec2(
    fbm(p * 1.45 + vec2(t * 0.6, -t * 0.4)),
    fbm(p * 1.45 + vec2(-t * 0.5, t * 0.7) + vec2(5.2, 1.3))
  );

  vec2 r = vec2(
    fbm(p * 1.8 + 2.4 * q + vec2(1.7, 9.2) + t * 0.35),
    fbm(p * 1.8 + 2.4 * q + vec2(8.3, 2.8) - t * 0.28)
  );

  float f = fbm(p * 1.6 + 2.2 * r);

  // Sharp caustic specular ridges
  float ridge1 = pow(clamp(1.0 - abs(f * 2.0 - 1.0), 0.0, 1.0), 3.4);
  float ridge2 = pow(clamp(1.0 - abs(length(q) - 0.82), 0.0, 1.0), 4.0);

  // --- Obsidian Dark Palette (Deep Abyss + Electric Sapphire + Molten Amber + Mercury) ---
  vec3 darkBase = vec3(0.012, 0.018, 0.036);
  vec3 darkSapphire = vec3(0.11, 0.46, 0.92);
  vec3 darkCyan = vec3(0.16, 0.72, 0.86);
  vec3 darkAmber = vec3(0.92, 0.54, 0.16);
  vec3 darkSpec = vec3(0.76, 0.90, 1.0);

  vec3 colDark = darkBase;
  colDark = mix(colDark, darkSapphire * 0.52, smoothstep(0.22, 0.78, f));
  colDark = mix(colDark, darkCyan * 0.44, smoothstep(0.35, 0.88, q.x) * 0.65);
  colDark += darkAmber * 0.36 * smoothstep(0.45, 0.92, r.y) * smoothstep(-0.3, 0.85, p.x);
  colDark += darkSpec * (ridge1 * 0.16 + ridge2 * 0.12);
  colDark += darkSapphire * 0.14 * exp(-mDist * 3.0);

  // --- Glacier Light Palette (Pearl Mist + Ice Azure + Warm Champagne) ---
  vec3 lightBase = vec3(0.925, 0.948, 0.980);
  vec3 lightAzure = vec3(0.54, 0.78, 0.98);
  vec3 lightChampagne = vec3(0.98, 0.82, 0.60);
  vec3 lightMint = vec3(0.68, 0.90, 0.88);

  vec3 colLight = lightBase;
  colLight = mix(colLight, lightAzure, smoothstep(0.25, 0.82, f) * 0.38);
  colLight = mix(colLight, lightChampagne, smoothstep(0.40, 0.90, r.y) * 0.36 * smoothstep(-0.4, 0.9, p.x));
  colLight = mix(colLight, lightMint, smoothstep(0.45, 0.92, q.y) * 0.22);
  colLight += vec3(1.0) * (ridge1 * 0.18);

  vec3 color = mix(colDark, colLight, uLightMode);
  fragColor = vec4(color, 1.0);
}
`;

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    console.warn('SORA shader compile error:', gl.getShaderInfoLog(s));
    gl.deleteShader(s);
    return null;
  }
  return s;
}

function initCanvas2DFallback(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let theme = document.documentElement.getAttribute('data-theme') || 'obsidian';
  let rafId = null;
  let t = 0;

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    draw();
  }

  function draw() {
    const w = canvas.width;
    const h = canvas.height;
    const isLight = theme === 'glacier';
    ctx.fillStyle = isLight ? '#ECF2FA' : '#03050A';
    ctx.fillRect(0, 0, w, h);

    const orbs = isLight
      ? [
          [0.2 + Math.sin(t) * 0.08, 0.25, 0.5, 'rgba(110,185,255,0.38)'],
          [0.82 + Math.cos(t * 0.8) * 0.07, 0.3, 0.45, 'rgba(255,198,125,0.36)'],
        ]
      : [
          [0.2 + Math.sin(t) * 0.08, 0.25, 0.5, 'rgba(42,132,248,0.34)'],
          [0.82 + Math.cos(t * 0.8) * 0.07, 0.3, 0.46, 'rgba(235,142,46,0.26)'],
          [0.5, 0.85, 0.52, 'rgba(30,180,200,0.22)'],
        ];

    for (const [ox, oy, rad, col] of orbs) {
      const g = ctx.createRadialGradient(ox * w, oy * h, 0, ox * w, oy * h, rad * Math.max(w, h));
      g.addColorStop(0, col);
      g.addColorStop(1, 'transparent');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
  }

  function loop() {
    t += 0.004;
    draw();
    rafId = requestAnimationFrame(loop);
  }

  const obs = new MutationObserver(() => {
    theme = document.documentElement.getAttribute('data-theme') || 'obsidian';
    draw();
  });
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  window.addEventListener('resize', resize, { passive: true });
  resize();
  if (!reduceMotion) loop();

  return () => {
    cancelAnimationFrame(rafId);
    obs.disconnect();
    window.removeEventListener('resize', resize);
  };
}

export function initAmbientBackdrop(canvas) {
  if (!canvas) return () => {};
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
  if (!gl) return initCanvas2DFallback(canvas);

  const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
  if (!vs || !fs) return initCanvas2DFallback(canvas);

  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.warn('SORA shader link error:', gl.getProgramInfoLog(prog));
    return initCanvas2DFallback(canvas);
  }

  const uRes = gl.getUniformLocation(prog, 'uRes');
  const uTime = gl.getUniformLocation(prog, 'uTime');
  const uMouse = gl.getUniformLocation(prog, 'uMouse');
  const uLightMode = gl.getUniformLocation(prog, 'uLightMode');

  const vao = gl.createVertexArray();
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
  let lightTarget = document.documentElement.getAttribute('data-theme') === 'glacier' ? 1.0 : 0.0;
  let lightCurrent = lightTarget;
  let rafId = null;
  const startTime = performance.now();

  function resize() {
    // Cap pixel ratio at 1.0 for buttery 60fps on fullscreen fragment shaders
    const dpr = Math.min(window.devicePixelRatio || 1, 1.0);
    canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
    canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);
    render(performance.now());
  }

  function onPointerMove(e) {
    mouse.tx = e.clientX / Math.max(window.innerWidth, 1);
    mouse.ty = 1.0 - e.clientY / Math.max(window.innerHeight, 1);
  }

  function render(now) {
    mouse.x += (mouse.tx - mouse.x) * 0.05;
    mouse.y += (mouse.ty - mouse.y) * 0.05;
    lightCurrent += (lightTarget - lightCurrent) * 0.08;

    const elapsed = reduceMotion ? 4.2 : (now - startTime) * 0.001;

    gl.useProgram(prog);
    gl.bindVertexArray(vao);
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uTime, elapsed);
    gl.uniform2f(uMouse, mouse.x, mouse.y);
    gl.uniform1f(uLightMode, lightCurrent);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function loop(now) {
    if (!document.hidden) render(now);
    rafId = requestAnimationFrame(loop);
  }

  const obs = new MutationObserver(() => {
    lightTarget = document.documentElement.getAttribute('data-theme') === 'glacier' ? 1.0 : 0.0;
    if (reduceMotion) {
      lightCurrent = lightTarget;
      render(performance.now());
    }
  });
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('pointermove', onPointerMove, { passive: true });

  resize();
  if (!reduceMotion) rafId = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(rafId);
    obs.disconnect();
    window.removeEventListener('resize', resize);
    window.removeEventListener('pointermove', onPointerMove);
  };
}
