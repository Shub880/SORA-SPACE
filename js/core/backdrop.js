/**
 * SORA WebGL2 GLSL ES 3.00 Obsidian Silk & Brushed Titanium Backdrop
 * Renders slow, monolithic domain-warped charcoal currents with whisper-subtle
 * cold titanium specular ridges and micro-cinema grain (zero banding, zero neon).
 * Automatically falls back to monochrome Canvas 2D if WebGL2 is unavailable.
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
uniform float uLightMode; // 0.0 = Obsidian Dark, 1.0 = Architectural Alabaster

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

  // Deliberate, slow horological drift
  float t = uTime * 0.085;

  // Restrained pointer optical warp
  vec2 dM = p - m;
  float mDist = length(dM);
  p += normalize(dM + 0.0001) * (0.042 * exp(-mDist * 2.6));

  // Two-stage domain-warped obsidian silk
  vec2 q = vec2(
    fbm(p * 1.35 + vec2(t * 0.5, -t * 0.35)),
    fbm(p * 1.35 + vec2(-t * 0.4, t * 0.55) + vec2(5.2, 1.3))
  );

  vec2 r = vec2(
    fbm(p * 1.65 + 2.1 * q + vec2(1.7, 9.2) + t * 0.25),
    fbm(p * 1.65 + 2.1 * q + vec2(8.3, 2.8) - t * 0.22)
  );

  float f = fbm(p * 1.5 + 1.9 * r);

  // Hairline metallic caustic ridges
  float ridge1 = pow(clamp(1.0 - abs(f * 2.0 - 1.0), 0.0, 1.0), 4.6);
  float ridge2 = pow(clamp(1.0 - abs(length(q) - 0.84), 0.0, 1.0), 5.2);

  // --- Obsidian Dark Luxury Palette (Absolute Obsidian + Charcoal + Smoked Graphite + Cold Titanium) ---
  vec3 obsidian    = vec3(0.015, 0.016, 0.020);
  vec3 charcoal    = vec3(0.052, 0.056, 0.066);
  vec3 graphite    = vec3(0.112, 0.118, 0.134);
  vec3 titanium    = vec3(0.780, 0.810, 0.865);

  vec3 colDark = obsidian;
  colDark = mix(colDark, charcoal, smoothstep(0.18, 0.78, f));
  colDark = mix(colDark, graphite, smoothstep(0.42, 0.90, r.x) * 0.58);
  colDark += titanium * (ridge1 * 0.085 + ridge2 * 0.055);

  // Subtle overhead studio slit light + soft cursor steel reflection
  float studioSlit = exp(-pow(p.y - 0.38, 2.0) * 5.2) * exp(-pow(p.x, 2.0) * 1.2);
  colDark += vec3(0.10, 0.11, 0.13) * studioSlit * 0.45;
  colDark += titanium * 0.032 * exp(-mDist * 3.4);

  // --- Glacier Light Palette (Cold Architectural Alabaster & Brushed Steel) ---
  vec3 alabaster = vec3(0.925, 0.930, 0.940);
  vec3 silverFog = vec3(0.835, 0.846, 0.864);
  vec3 slateMist = vec3(0.755, 0.770, 0.794);

  vec3 colLight = alabaster;
  colLight = mix(colLight, silverFog, smoothstep(0.22, 0.82, f) * 0.62);
  colLight = mix(colLight, slateMist, smoothstep(0.42, 0.90, r.y) * 0.32);
  colLight += vec3(1.0) * (ridge1 * 0.14);

  vec3 color = mix(colDark, colLight, uLightMode);

  // Barely perceptible cinema micro-grain (eliminates 8-bit dark banding)
  float grain = (hash(gl_FragCoord.xy + vec2(fract(uTime) * 37.0, 19.0)) - 0.5) * 0.013;
  color = clamp(color + grain, 0.0, 1.0);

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
    ctx.fillStyle = isLight ? '#ECEEF1' : '#040406';
    ctx.fillRect(0, 0, w, h);

    const orbs = isLight
      ? [
          [0.25 + Math.sin(t) * 0.06, 0.25, 0.5, 'rgba(180,186,198,0.28)'],
          [0.78 + Math.cos(t * 0.8) * 0.05, 0.65, 0.48, 'rgba(205,210,220,0.32)'],
        ]
      : [
          [0.24 + Math.sin(t) * 0.06, 0.22, 0.52, 'rgba(128,136,154,0.11)'],
          [0.78 + Math.cos(t * 0.7) * 0.05, 0.62, 0.48, 'rgba(86,92,108,0.12)'],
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
    t += 0.0025;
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
    mouse.x += (mouse.tx - mouse.x) * 0.04;
    mouse.y += (mouse.ty - mouse.y) * 0.04;
    lightCurrent += (lightTarget - lightCurrent) * 0.07;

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
