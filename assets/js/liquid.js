/* ════════════════════════════════════════════════════
   FONDO LÍQUIDO INTERACTIVO (portada)
   Esferas tipo "metaball" dibujadas con WebGL: cuando se
   acercan se funden como si fueran líquido.
   - El cursor es una gota más: se fusiona y empuja.
   - Puedes agarrar una esfera, arrastrarla y lanzarla.
   - Se pausa cuando la portada no está en pantalla.
════════════════════════════════════════════════════ */
(() => {
  const hero = document.getElementById('hero');
  const canvas = document.getElementById('liquid');
  if (!hero || !canvas) return;

  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false, alpha: true });
  if (!gl) { canvas.remove(); return; } // sin WebGL: la portada se queda como estaba

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const MAX = 12; // máximo de esferas (debe coincidir con el shader)

  /* ── Shaders ───────────────────────────────────── */
  const vertSrc = `
    attribute vec2 p;
    void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

  const fragSrc = `
    precision highp float;
    uniform vec3 uBalls[${MAX}];   // x, y, radio (en píxeles CSS)
    uniform int  uCount;
    uniform float uScale;          // píxeles de dispositivo por píxel CSS
    uniform float uHeight;         // alto del canvas en píxeles CSS
    uniform float uTime;
    uniform float uAlpha;          // opacidad del líquido

    void main(){
      vec2 p = vec2(gl_FragCoord.x, gl_FragCoord.y) / uScale;
      p.y = uHeight - p.y;

      float f = 0.0;
      vec2 g = vec2(0.0);
      for (int i = 0; i < ${MAX}; i++) {
        if (i >= uCount) break;
        vec2 d = p - uBalls[i].xy;
        float r2 = uBalls[i].z * uBalls[i].z;
        float d2 = dot(d, d) + 1.0;
        f += r2 / d2;
        g += -2.0 * r2 * d / (d2 * d2);
      }

      // Borde suavizado (antialias) a partir del gradiente del campo
      float gLen = length(g) + 1e-4;
      float edge = clamp((f - 1.0) / gLen + 0.5, 0.0, 1.0);
      if (edge <= 0.0) {
        // Halo muy suave alrededor del líquido
        float glow = smoothstep(0.25, 1.0, f) * 0.18;
        gl_FragColor = vec4(vec3(1.0, 0.48, 0.24) * glow, glow);
        return;
      }

      // Normal "3D" a partir del gradiente → aspecto de gota brillante
      // Altura h = 1 - 1/f  →  gota redondeada sin "hoyuelos" en el centro
      vec2 gh = g / (f * f);
      vec3 n = normalize(vec3(gh * 95.0, 1.0));
      vec3 L = normalize(vec3(-0.45, -0.6, 0.85));
      vec3 V = vec3(0.0, 0.0, 1.0);
      vec3 H = normalize(L + V);

      float diff = max(dot(n, L), 0.0);
      float spec = pow(max(dot(n, H), 0.0), 80.0);
      float fres = pow(1.0 - max(n.z, 0.0), 1.6);

      vec3 deep  = vec3(0.30, 0.07, 0.02);
      vec3 base  = vec3(0.92, 0.36, 0.14);
      vec3 light = vec3(1.00, 0.72, 0.50);
      // Ligera variación de color en el tiempo
      float shift = 0.5 + 0.5 * sin(uTime * 0.4 + p.x * 0.004 + p.y * 0.003);
      vec3 col = mix(deep, mix(base, light, shift * 0.3), diff * 0.75 + 0.1);
      col += fres * vec3(1.0, 0.55, 0.3) * 0.55;
      col += spec * 0.75;

      float a = edge * uAlpha;
      gl_FragColor = vec4(col * a, a);
    }`;

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }

  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, vertSrc));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fragSrc));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (e) {
    console.warn('Fondo líquido desactivado:', e);
    canvas.remove();
    return;
  }
  gl.useProgram(prog);

  // Un rectángulo que cubre todo el canvas
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const uBalls = gl.getUniformLocation(prog, 'uBalls');
  const uCount = gl.getUniformLocation(prog, 'uCount');
  const uScale = gl.getUniformLocation(prog, 'uScale');
  const uHeight = gl.getUniformLocation(prog, 'uHeight');
  const uTime = gl.getUniformLocation(prog, 'uTime');
  const uAlpha = gl.getUniformLocation(prog, 'uAlpha');

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  /* ── Tamaño ─────────────────────────────────────── */
  let W = 0, H = 0, scale = 1;
  function resize() {
    const rect = hero.getBoundingClientRect();
    W = rect.width; H = rect.height;
    // Resolución algo reducida: el líquido es suave y así va fluido en cualquier equipo
    scale = Math.min(window.devicePixelRatio || 1, 1.5) * 0.75;
    canvas.width = Math.round(W * scale);
    canvas.height = Math.round(H * scale);
    gl.viewport(0, 0, canvas.width, canvas.height);
    placeHomes();
  }

  /* ── Esferas ────────────────────────────────────── */
  // Posiciones "hogar" relativas (0–1). Se concentran a la derecha para no tapar el texto.
  const layout = [
    [0.88, 0.22, 1.00], [0.95, 0.50, 0.70], [0.78, 0.36, 0.50],
    [0.90, 0.80, 0.80], [0.70, 0.12, 0.40], [1.00, 0.10, 0.55],
    [0.80, 0.66, 0.42], [0.04, 0.92, 0.60],
  ];
  const balls = layout.map(([hx, hy, s], i) => ({
    hx, hy, s, x: 0, y: 0, vx: 0, vy: 0, r: 0,
    phase: i * 1.7, speed: 0.25 + (i % 3) * 0.08,
  }));

  function baseRadius() {
    // Las esferas escalan con la pantalla (más pequeñas en móvil)
    return Math.max(38, Math.min(W, H * 1.4) * 0.075);
  }
  let placed = false;
  function placeHomes() {
    const R = baseRadius();
    const mobile = W < 720;
    balls.forEach((b) => {
      b.r = R * b.s * (mobile ? 0.8 : 1);
      if (!placed) { b.x = b.hx * W; b.y = b.hy * H; }
    });
    placed = true;
  }

  /* ── Puntero ───────────────────────────────────── */
  const pointer = { x: -9999, y: -9999, active: false, r: 0 };
  let grabbed = null, grabDX = 0, grabDY = 0, lastPX = 0, lastPY = 0, lastPT = 0, throwVX = 0, throwVY = 0;

  function local(e) {
    const rect = hero.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  hero.addEventListener('pointermove', (e) => {
    const p = local(e);
    const now = performance.now();
    const dt = Math.max(now - lastPT, 1);
    throwVX = (p.x - lastPX) / dt * 16; throwVY = (p.y - lastPY) / dt * 16;
    lastPX = p.x; lastPY = p.y; lastPT = now;
    pointer.x = p.x; pointer.y = p.y; pointer.active = true;
    if (grabbed) {
      grabbed.x = p.x + grabDX; grabbed.y = p.y + grabDY;
      window.getSelection()?.removeAllRanges();
    }
  });
  hero.addEventListener('pointerleave', () => { pointer.active = false; release(); });

  hero.addEventListener('pointerdown', (e) => {
    // No interferimos con enlaces ni botones
    if (e.target.closest('a, button')) return;
    const p = local(e);
    let best = null, bestD = Infinity;
    balls.forEach((b) => {
      const d = Math.hypot(b.x - p.x, b.y - p.y);
      if (d < b.r * 1.4 && d < bestD) { best = b; bestD = d; }
    });
    if (best) {
      grabbed = best; grabDX = best.x - p.x; grabDY = best.y - p.y;
      hero.classList.add('liquid-grabbing');
      hero.setPointerCapture?.(e.pointerId);
      e.preventDefault();
    }
  });
  function release() {
    if (!grabbed) return;
    grabbed.vx = throwVX; grabbed.vy = throwVY; // ¡lanzada!
    grabbed = null;
    hero.classList.remove('liquid-grabbing');
  }
  hero.addEventListener('pointerup', release);
  // Evita seleccionar texto mientras arrastras una esfera
  hero.addEventListener('mousedown', (e) => { if (grabbed) e.preventDefault(); });
  hero.addEventListener('selectstart', (e) => { if (grabbed) e.preventDefault(); });
  hero.addEventListener('pointercancel', release);

  // Cursor "mano" cuando estás encima de una esfera
  function updateCursor() {
    if (grabbed || !pointer.active) return;
    const over = balls.some((b) => Math.hypot(b.x - pointer.x, b.y - pointer.y) < b.r * 1.4);
    hero.classList.toggle('liquid-hover', over);
  }

  /* ── Física ────────────────────────────────────── */
  function step(t) {
    const R = baseRadius();
    pointer.r += ((pointer.active && !grabbed ? R * 0.42 : 0) - pointer.r) * 0.12;

    balls.forEach((b) => {
      if (b === grabbed) return;
      // Deriva suave alrededor de su posición hogar
      const tx = b.hx * W + Math.sin(t * b.speed + b.phase) * R * 0.55;
      const ty = b.hy * H + Math.cos(t * b.speed * 0.8 + b.phase) * R * 0.45;
      b.vx += (tx - b.x) * 0.0016;
      b.vy += (ty - b.y) * 0.0016;

      // Las esferas cercanas se sienten atraídas por el cursor y se funden con él
      if (pointer.active && !grabbed) {
        const dx = pointer.x - b.x, dy = pointer.y - b.y;
        const d = Math.hypot(dx, dy) + 0.01;
        const reach = b.r + R * 1.6;
        if (d < reach && d > b.r * 0.5) {
          const pull = (1 - d / reach) * 0.35;
          b.vx += (dx / d) * pull; b.vy += (dy / d) * pull;
        }
      }

      b.vx *= 0.94; b.vy *= 0.94; // rozamiento
      b.x += b.vx; b.y += b.vy;

      // Rebote suave en los bordes
      if (b.x < -b.r * 0.5) { b.x = -b.r * 0.5; b.vx *= -0.6; }
      if (b.x > W + b.r * 0.5) { b.x = W + b.r * 0.5; b.vx *= -0.6; }
      if (b.y < -b.r * 0.5) { b.y = -b.r * 0.5; b.vy *= -0.6; }
      if (b.y > H + b.r * 0.5) { b.y = H + b.r * 0.5; b.vy *= -0.6; }
    });
  }

  /* ── Dibujo ────────────────────────────────────── */
  const data = new Float32Array(MAX * 3);
  function draw(t) {
    let n = 0;
    balls.forEach((b) => { data[n * 3] = b.x; data[n * 3 + 1] = b.y; data[n * 3 + 2] = b.r; n++; });
    if (pointer.r > 1) { data[n * 3] = pointer.x; data[n * 3 + 1] = pointer.y; data[n * 3 + 2] = pointer.r; n++; }
    gl.uniform3fv(uBalls, data);
    gl.uniform1i(uCount, n);
    gl.uniform1f(uScale, scale);
    gl.uniform1f(uHeight, H);
    gl.uniform1f(uTime, t);
    gl.uniform1f(uAlpha, W < 720 ? 0.55 : 0.85); // en móvil más tenue: el texto ocupa todo el ancho
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /* ── Bucle (solo cuando la portada se ve) ──────── */
  let running = false, raf = 0;
  const t0 = performance.now();
  function frame(now) {
    const t = (now - t0) / 1000;
    step(t);
    updateCursor();
    draw(t);
    raf = requestAnimationFrame(frame);
  }
  function start() { if (!running && !reduceMotion) { running = true; raf = requestAnimationFrame(frame); } }
  function stop() { running = false; cancelAnimationFrame(raf); }

  new IntersectionObserver(([entry]) => (entry.isIntersecting ? start() : stop())).observe(hero);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  window.addEventListener('resize', resize);

  resize();
  // Con "reducir movimiento" se dibuja una sola vez, quieto
  if (reduceMotion) { step(0); draw(0); window.addEventListener('resize', () => draw(0)); }
  canvas.classList.add('ready');
})();
