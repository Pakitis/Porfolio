/* ════════════════════════════════════════════════════
   FONDO LÍQUIDO INTERACTIVO (portada)
   Esferas tipo "metaball" dibujadas con WebGL: cuando se
   acercan se funden como si fueran líquido.
   - Arrástralas a donde quieras, júntalas para hacerlas
     más grandes, lánzalas o divídelas con doble clic.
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
  // s = tamaño relativo. Al fusionar dos esferas se suma su área: s = √(s1² + s2²).
  const layout = [
    [0.88, 0.22, 1.00], [0.95, 0.50, 0.70], [0.78, 0.36, 0.50],
    [0.90, 0.80, 0.80], [0.70, 0.12, 0.40], [1.00, 0.10, 0.55],
    [0.80, 0.66, 0.42], [0.04, 0.92, 0.60],
  ];
  let seed = 0;
  function makeBall(hx, hy, s, extra = {}) {
    seed++;
    return {
      hx, hy, s, ds: s,           // ds = tamaño que se ve (crece/encoge suavemente hacia s)
      x: hx * W, y: hy * H, vx: 0, vy: 0, r: 0,
      phase: seed * 1.7, speed: 0.22 + (seed % 3) * 0.07,
      ...extra,
    };
  }
  let balls = [];

  function baseRadius() {
    // Las esferas escalan con la pantalla (más pequeñas en móvil)
    return Math.max(34, Math.min(W, H * 1.4) * 0.075) * (W < 720 ? 0.8 : 1);
  }
  function placeHomes() {
    if (!balls.length) balls = layout.map(([hx, hy, s]) => makeBall(hx, hy, s));
  }
  function updateRadii() {
    const R = baseRadius();
    balls.forEach((b) => { b.ds += (b.s - b.ds) * 0.12; b.r = R * b.ds; });
  }

  /* ── Interacción ───────────────────────────────────
     - Arrastrar: mueve la esfera a donde quieras (se queda ahí).
     - Soltarla encima de otra: se fusionan en una más grande.
     - Lanzarla: si choca con otra, también se fusionan.
     - Doble clic / doble toque: la divide en dos.            */
  let grabbed = null, grabDX = 0, grabDY = 0;
  let lastPX = 0, lastPY = 0, lastPT = 0, throwVX = 0, throwVY = 0;
  let hoverX = -9999, hoverY = -9999;

  function local(e) {
    const rect = hero.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }
  function ballAt(x, y) {
    let best = null, bestD = Infinity;
    balls.forEach((b) => {
      const d = Math.hypot(b.x - x, b.y - y);
      if (d < b.r * 1.15 && d < bestD) { best = b; bestD = d; }
    });
    return best;
  }
  // Fija la posición actual como nuevo "hogar" (para que se quede donde la dejas)
  function settle(b) { b.hx = b.x / W; b.hy = b.y / H; }

  function merge(a, b) {
    // "a" absorbe a "b": conserva el área total y se coloca en el centro de masas
    const wa = a.s * a.s, wb = b.s * b.s;
    a.x = (a.x * wa + b.x * wb) / (wa + wb);
    a.y = (a.y * wa + b.y * wb) / (wa + wb);
    a.vx = (a.vx * wa + b.vx * wb) / (wa + wb);
    a.vy = (a.vy * wa + b.vy * wb) / (wa + wb);
    a.s = Math.min(Math.sqrt(wa + wb), 2.6);   // límite para que no tape toda la portada
    balls = balls.filter((x) => x !== b);
    if (grabbed === b) grabbed = a;
    settle(a);
  }
  function tryMerge(a) {
    for (const b of balls) {
      if (b === a) continue;
      if (Math.hypot(a.x - b.x, a.y - b.y) < (a.r + b.r) * 0.6) { merge(a, b); return true; }
    }
    return false;
  }
  function split(b) {
    if (balls.length >= MAX || b.s < 0.45) return;
    const s = b.s / Math.SQRT2;            // dos mitades con la misma área total
    const ang = Math.random() * Math.PI * 2;
    const off = b.r * 0.9;
    const twin = makeBall(b.hx, b.hy, s, {
      x: b.x, y: b.y, ds: b.ds,
      vx: Math.cos(ang + Math.PI) * 9, vy: Math.sin(ang + Math.PI) * 9,
    });
    b.s = s;
    b.vx = Math.cos(ang) * 9; b.vy = Math.sin(ang) * 9;
    b.hx = (b.x + Math.cos(ang) * off) / W; b.hy = (b.y + Math.sin(ang) * off) / H;
    twin.hx = (b.x - Math.cos(ang) * off) / W; twin.hy = (b.y - Math.sin(ang) * off) / H;
    twin.noMergeUntil = b.noMergeUntil = performance.now() + 900;
    balls.push(twin);
  }

  hero.addEventListener('pointermove', (e) => {
    const p = local(e);
    const now = performance.now();
    const dt = Math.max(now - lastPT, 1);
    throwVX = ((p.x - lastPX) / dt) * 16; throwVY = ((p.y - lastPY) / dt) * 16;
    lastPX = p.x; lastPY = p.y; lastPT = now;
    hoverX = p.x; hoverY = p.y;
    if (grabbed) {
      grabbed.x = p.x + grabDX; grabbed.y = p.y + grabDY;
      grabbed.vx = 0; grabbed.vy = 0;
      window.getSelection()?.removeAllRanges();
    }
  });
  hero.addEventListener('pointerleave', () => { hoverX = hoverY = -9999; });

  let lastDown = { t: 0, b: null };
  hero.addEventListener('pointerdown', (e) => {
    if (e.target.closest('a, button')) return; // enlaces y botones funcionan normal
    const p = local(e);
    const b = ballAt(p.x, p.y);
    if (!b) return;
    e.preventDefault();
    const now = performance.now();
    // Doble clic / doble toque sobre la misma esfera → dividir
    if (lastDown.b === b && now - lastDown.t < 320) { split(b); lastDown = { t: 0, b: null }; return; }
    lastDown = { t: now, b };
    grabbed = b; grabDX = b.x - p.x; grabDY = b.y - p.y;
    lastPX = p.x; lastPY = p.y; lastPT = now; throwVX = throwVY = 0;
    hero.classList.add('liquid-grabbing');
    try { hero.setPointerCapture(e.pointerId); } catch (_) {}
  });
  function release() {
    if (!grabbed) return;
    const b = grabbed;
    grabbed = null;
    hero.classList.remove('liquid-grabbing');
    // Si la sueltas encima de otra → se fusionan
    if (tryMerge(b)) return;
    // Si la sueltas con velocidad sale lanzada; si no, se queda donde la dejas
    const fast = Math.hypot(throwVX, throwVY) > 4 && performance.now() - lastPT < 80;
    if (fast) { b.vx = throwVX; b.vy = throwVY; b.thrownUntil = performance.now() + 1500; }
    settle(b);
  }
  hero.addEventListener('pointerup', release);
  hero.addEventListener('pointercancel', release);

  // Evita seleccionar texto o hacer scroll mientras manipulas una esfera
  hero.addEventListener('mousedown', (e) => { if (grabbed) e.preventDefault(); });
  hero.addEventListener('selectstart', (e) => { if (grabbed) e.preventDefault(); });
  hero.addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    if (!t || e.target.closest('a, button')) return;
    const p = local(t);
    if (ballAt(p.x, p.y)) e.preventDefault();
  }, { passive: false });
  hero.addEventListener('touchmove', (e) => { if (grabbed) e.preventDefault(); }, { passive: false });

  // Cursor "mano" cuando estás encima de una esfera
  function updateCursor() {
    if (grabbed) return;
    hero.classList.toggle('liquid-hover', !!ballAt(hoverX, hoverY));
  }

  /* ── Física ────────────────────────────────────── */
  function step(t) {
    const R = baseRadius();
    updateRadii();
    const now = performance.now();

    balls.forEach((b) => {
      if (b === grabbed) return;
      // Flota suavemente alrededor de su sitio (más lento cuanto más grande)
      const amp = R * 0.35 / Math.max(b.ds, 0.6);
      const tx = b.hx * W + Math.sin(t * b.speed + b.phase) * amp;
      const ty = b.hy * H + Math.cos(t * b.speed * 0.8 + b.phase) * amp * 0.8;
      // Tras un lanzamiento el muelle está flojo para que recorra distancia
      const k = b.thrownUntil > now ? 0.0002 : 0.0025;
      b.vx += (tx - b.x) * k;
      b.vy += (ty - b.y) * k;

      b.vx *= 0.95; b.vy *= 0.95; // rozamiento
      b.x += b.vx; b.y += b.vy;

      // Rebote en los bordes
      const m = b.r * 0.4;
      if (b.x < -m) { b.x = -m; b.vx = Math.abs(b.vx) * 0.6; }
      if (b.x > W + m) { b.x = W + m; b.vx = -Math.abs(b.vx) * 0.6; }
      if (b.y < -m) { b.y = -m; b.vy = Math.abs(b.vy) * 0.6; }
      if (b.y > H + m) { b.y = H + m; b.vy = -Math.abs(b.vy) * 0.6; }

      // Una esfera lanzada que choca con otra se fusiona
      if (b.thrownUntil > now && !(b.noMergeUntil > now)) {
        if (tryMerge(b)) return;
      }
      // Al terminar el lanzamiento, se queda donde ha parado
      if (b.thrownUntil && b.thrownUntil <= now) { b.thrownUntil = 0; settle(b); }
    });
  }

  /* ── Dibujo ────────────────────────────────────── */
  const data = new Float32Array(MAX * 3);
  function draw(t) {
    let n = 0;
    data.fill(0);
    balls.forEach((b) => { data[n * 3] = b.x; data[n * 3 + 1] = b.y; data[n * 3 + 2] = b.r; n++; });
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
  hero.classList.add('liquid-on'); // muestra la pista "Arrastra las esferas"
})();
