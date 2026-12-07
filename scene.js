/*
 * CENA 3D: escultura de partículas em WebGL puro, sem bibliotecas.
 * As partículas mudam de forma conforme a rolagem conta a história da página:
 *   início   → esfera (a ideia)
 *   projetos → galáxia (as ideias ganhando o mundo)
 *   sobre    → nó (curiosidade, aprendizado)
 *   contato  → "olá." escrito com partículas
 * Mova o cursor para afastar as partículas; clique para uma onda de choque.
 * Sem WebGL, o site continua igual. Com movimento reduzido, a cena fica estática.
 */
(() => {
  "use strict";

  const canvas = document.querySelector(".scene");
  if (!canvas) return;
  const gl = canvas.getContext("webgl", { antialias: false, alpha: true, premultipliedAlpha: true });
  if (!gl) {
    canvas.remove();
    return;
  }

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const isSmall = () => window.innerWidth < 700;
  const COUNT = isSmall() ? 5200 : 9000;

  /* ---------- Formas ---------- */
  const TAU = Math.PI * 2;
  const rand = mulberry32(7);

  function mulberry32(seed) {
    return () => {
      seed |= 0;
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const gauss = () => {
    const u = Math.max(rand(), 1e-6);
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * rand());
  };

  function sphere() {
    const out = new Float32Array(COUNT * 3);
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < COUNT; i++) {
      const y = 1 - (i / (COUNT - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const a = golden * i;
      const shell = rand() < 0.82 ? 1 + gauss() * 0.012 : 0.55 + rand() * 0.4;
      out[i * 3] = Math.cos(a) * r * shell;
      out[i * 3 + 1] = y * shell;
      out[i * 3 + 2] = Math.sin(a) * r * shell;
    }
    return out;
  }

  function galaxy() {
    const out = new Float32Array(COUNT * 3);
    const arms = 3;
    const tilt = 1.05;
    for (let i = 0; i < COUNT; i++) {
      const radius = Math.pow(rand(), 0.7) * 2.4 + 0.05;
      const arm = ((i % arms) / arms) * TAU;
      const angle = arm + radius * 1.7 + gauss() * 0.22 * (1.2 - radius / 2.4);
      const x = Math.cos(angle) * radius + gauss() * 0.06;
      const z = Math.sin(angle) * radius + gauss() * 0.06;
      const y = gauss() * 0.07 * (1.4 - radius / 2.4);
      out[i * 3] = x;
      out[i * 3 + 1] = y * Math.cos(tilt) - z * Math.sin(tilt);
      out[i * 3 + 2] = y * Math.sin(tilt) + z * Math.cos(tilt);
    }
    return out;
  }

  function torusKnot() {
    const out = new Float32Array(COUNT * 3);
    const p = 2;
    const q = 3;
    const point = (t) => {
      const r = 0.62 + 0.26 * Math.cos(q * t);
      return [r * Math.cos(p * t), r * Math.sin(p * t), 0.26 * Math.sin(q * t)];
    };
    for (let i = 0; i < COUNT; i++) {
      const t = (i / COUNT) * TAU;
      const a = point(t);
      const b = point(t + 0.001);
      // Base ortonormal ao longo da curva para espalhar as partículas num tubo.
      const tx = b[0] - a[0];
      const ty = b[1] - a[1];
      const tz = b[2] - a[2];
      const tl = Math.hypot(tx, ty, tz);
      const T = [tx / tl, ty / tl, tz / tl];
      let N = [T[1], -T[0], 0];
      const nl = Math.hypot(N[0], N[1]) || 1;
      N = [N[0] / nl, N[1] / nl, 0];
      const B = [T[1] * N[2] - T[2] * N[1], T[2] * N[0] - T[0] * N[2], T[0] * N[1] - T[1] * N[0]];
      const theta = rand() * TAU;
      const tube = 0.09 * Math.sqrt(rand());
      const c = Math.cos(theta) * tube;
      const s = Math.sin(theta) * tube;
      out[i * 3] = a[0] + N[0] * c + B[0] * s;
      out[i * 3 + 1] = a[1] + N[1] * c + B[1] * s;
      out[i * 3 + 2] = a[2] + N[2] * c + B[2] * s;
    }
    return out;
  }

  function text(word) {
    const w = 900;
    const h = 360;
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '600 300px "Geist", Arial, sans-serif';
    ctx.fillText(word, w / 2, h / 2 + 10);
    const data = ctx.getImageData(0, 0, w, h).data;
    const filled = [];
    for (let y = 0; y < h; y += 2) {
      for (let x = 0; x < w; x += 2) {
        if (data[(y * w + x) * 4 + 3] > 140) filled.push(x, y);
      }
    }
    const out = new Float32Array(COUNT * 3);
    const pairs = filled.length / 2;
    if (!pairs) return sphere();
    const scale = 2.3 / w;
    for (let i = 0; i < COUNT; i++) {
      const k = Math.floor(rand() * pairs) * 2;
      out[i * 3] = (filled[k] - w / 2 + rand() * 2) * scale;
      out[i * 3 + 1] = -(filled[k + 1] - h / 2 + rand() * 2) * scale;
      out[i * 3 + 2] = gauss() * 0.03;
    }
    return out;
  }

  /* ---------- Shaders ---------- */
  const vertexSource = `
    precision highp float;
    attribute vec3 aP0;
    attribute vec3 aP1;
    attribute vec3 aP2;
    attribute vec3 aP3;
    attribute vec4 aRand;
    uniform float uMorph;
    uniform float uTime;
    uniform float uScale;
    uniform float uPixel;
    uniform float uPulse;
    uniform float uNoise;
    uniform vec3 uOffset;
    uniform vec2 uMouse;
    uniform float uMouseOn;
    uniform mat3 uRot;
    uniform mat4 uProj;
    varying float vAlpha;
    varying float vTint;

    vec3 shape(float i) {
      if (i < 0.5) return aP0;
      if (i < 1.5) return aP1;
      if (i < 2.5) return aP2;
      return aP3;
    }

    void main() {
      float base = min(floor(uMorph), 2.0);
      float f = uMorph - base;
      // Cada partícula parte em um momento diferente: a transição parece orgânica.
      float delay = aRand.x * 0.45;
      float t = smoothstep(delay, delay + 0.55, f);
      vec3 p = mix(shape(base), shape(base + 1.0), t);
      // No meio do caminho as partículas se soltam e voam.
      p += (aRand.yzw - 0.5) * sin(t * 3.14159) * 1.4;

      // Respiração suave.
      p += uNoise * 0.035 * vec3(
        sin(uTime * 0.9 + p.y * 3.1 + aRand.x * 6.0),
        cos(uTime * 0.7 + p.z * 2.7 + aRand.y * 6.0),
        sin(uTime * 0.8 + p.x * 2.9 + aRand.z * 6.0)
      );

      vec3 world = uRot * p * uScale;
      // Onda de choque ao clicar.
      world += normalize(world + 0.0001) * uPulse * (0.4 + aRand.y) * 0.9;
      world += uOffset;

      // O cursor afasta as partículas.
      vec2 d = world.xy - uMouse;
      float dist = length(d);
      float force = smoothstep(0.6, 0.0, dist) * uMouseOn;
      world.xy += normalize(d + 0.0001) * force * 0.32;
      world.z += force * 0.25;

      vec4 view = vec4(world.x, world.y, world.z - 6.0, 1.0);
      gl_Position = uProj * view;
      float depth = clamp((world.z - uOffset.z + uScale) / (2.0 * uScale), 0.0, 1.0);
      vAlpha = 0.35 + depth * 0.65;
      vTint = aRand.z + force;
      gl_PointSize = uPixel * (0.6 + aRand.w * 0.9) * (1.0 + force * 1.5) * 6.0 / -view.z;
    }
  `;

  const fragmentSource = `
    precision mediump float;
    uniform float uOpacity;
    varying float vAlpha;
    varying float vTint;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      float a = smoothstep(0.5, 0.05, d) * vAlpha * uOpacity;
      vec3 lime = vec3(0.773, 0.949, 0.467);
      vec3 pale = vec3(0.941, 0.941, 0.914);
      vec3 color = mix(lime, pale, clamp(vTint * 0.55, 0.0, 1.0));
      gl_FragColor = vec4(color * a, a);
    }
  `;

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader));
    }
    return shader;
  }

  let program;
  try {
    program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, vertexSource));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragmentSource));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  } catch (error) {
    console.warn("Cena 3D desativada:", error);
    canvas.remove();
    return;
  }
  gl.useProgram(program);

  const uniform = {};
  [
    "uMorph", "uTime", "uScale", "uPixel", "uPulse", "uNoise", "uOffset",
    "uMouse", "uMouseOn", "uRot", "uProj", "uOpacity",
  ].forEach((name) => (uniform[name] = gl.getUniformLocation(program, name)));

  function attribute(name, data, size) {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const location = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0);
  }

  const randoms = new Float32Array(COUNT * 4);
  for (let i = 0; i < randoms.length; i++) randoms[i] = rand();
  attribute("aRand", randoms, 4);
  attribute("aP0", sphere(), 3);
  attribute("aP1", galaxy(), 3);
  attribute("aP2", torusKnot(), 3);
  // Texto provisório até a fonte Geist carregar.
  attribute("aP3", text("olá."), 3);
  if (document.fonts && document.fonts.load) {
    document.fonts.load('600 300px "Geist"').then(() => {
      attribute("aP3", text("olá."), 3);
      requestRender();
    });
  }

  gl.disable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);

  /* ---------- Roteiro: posição, tamanho e brilho por seção ---------- */
  // x e y em fração da metade da tela; s em relação ao menor lado.
  const desktopFrames = [
    { x: 0.56, y: -0.04, s: 0.56, o: 1, spin: 1 },
    { x: 0.0, y: 0.0, s: 1.25, o: 0.6, spin: 0.35 },
    { x: 0.66, y: 0.12, s: 0.55, o: 0.3, spin: 1 },
    { x: 0.56, y: -0.02, s: 0.82, o: 1, spin: 0 },
  ];
  const mobileFrames = [
    { x: 0.62, y: 0.56, s: 0.5, o: 0.5, spin: 1 },
    { x: 0.0, y: 0.0, s: 1.3, o: 0.5, spin: 0.35 },
    { x: 0.0, y: 0.1, s: 0.8, o: 0.22, spin: 1 },
    { x: 0.0, y: -0.68, s: 0.8, o: 0.7, spin: 0 },
  ];
  const sections = ["#inicio", "#projetos", "#sobre", "#contato"].map((id) => document.querySelector(id));

  let anchors = [0, 1, 2, 3];
  function measure() {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    anchors = sections.map((section, i) => {
      if (!section || i === 0) return 0;
      const top = section.getBoundingClientRect().top + window.scrollY;
      return Math.min(top - window.innerHeight * 0.45, max);
    });
  }

  function scrollMorph() {
    const y = window.scrollY;
    for (let i = 0; i < anchors.length - 1; i++) {
      if (y < anchors[i + 1]) {
        const span = Math.max(anchors[i + 1] - anchors[i], 1);
        const raw = Math.min(Math.max((y - anchors[i]) / span, 0), 1);
        // Mantém a forma estável no meio da seção e transforma perto das bordas.
        const eased = raw < 0.35 ? 0 : raw > 0.95 ? 1 : (raw - 0.35) / 0.6;
        return i + eased;
      }
    }
    return anchors.length - 1;
  }

  const lerp = (a, b, t) => a + (b - a) * t;
  function frameAt(m) {
    const frames = isSmall() ? mobileFrames : desktopFrames;
    const i = Math.min(Math.floor(m), frames.length - 2);
    const t = m - i;
    const e = t * t * (3 - 2 * t);
    const a = frames[i];
    const b = frames[i + 1];
    return {
      x: lerp(a.x, b.x, e),
      y: lerp(a.y, b.y, e),
      s: lerp(a.s, b.s, e),
      o: lerp(a.o, b.o, e),
      spin: lerp(a.spin, b.spin, e),
    };
  }

  /* ---------- Estado e interação ---------- */
  let width = 0;
  let height = 0;
  let halfW = 1;
  let halfH = 1;
  let pixel = 1;
  const fov = (45 * Math.PI) / 180;

  function resize() {
    pixel = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * pixel);
    canvas.height = Math.round(height * pixel);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const aspect = width / height;
    halfH = Math.tan(fov / 2) * 6;
    halfW = halfH * aspect;
    const f = 1 / Math.tan(fov / 2);
    const near = 0.1;
    const far = 50;
    // Matriz de projeção perspectiva (coluna principal).
    gl.uniformMatrix4fv(
      uniform.uProj,
      false,
      new Float32Array([
        f / aspect, 0, 0, 0,
        0, f, 0, 0,
        0, 0, (far + near) / (near - far), -1,
        0, 0, (2 * far * near) / (near - far), 0,
      ]),
    );
    gl.uniform1f(uniform.uPixel, pixel * Math.min(height, 1100) / 260);
    measure();
  }

  const mouse = { x: 0, y: 0, tx: 0, ty: 0, on: 0, target: 0, nx: 0, ny: 0 };
  window.addEventListener(
    "pointermove",
    (event) => {
      mouse.nx = (event.clientX / width) * 2 - 1;
      mouse.ny = -((event.clientY / height) * 2 - 1);
      mouse.tx = mouse.nx * halfW;
      mouse.ty = mouse.ny * halfH;
      mouse.target = event.pointerType === "mouse" ? 1 : 0.7;
      requestRender();
    },
    { passive: true },
  );
  document.addEventListener("pointerleave", () => (mouse.target = 0));
  window.addEventListener("blur", () => (mouse.target = 0));

  let pulse = 0;
  window.addEventListener(
    "pointerdown",
    (event) => {
      if (event.target.closest("a, button")) return;
      pulse = 1;
      requestRender();
    },
    { passive: true },
  );

  /* ---------- Desenho ---------- */
  let morph = scrollMorph();
  let angle = 0;
  let tiltX = 0;
  let tiltY = 0;
  let time = 0;
  let last = performance.now();
  let running = false;

  function rotation(yaw, pitch) {
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    // R = Rx(pitch) * Ry(yaw), em coluna principal.
    return new Float32Array([cy, sp * sy, -cp * sy, 0, cp, sp, sy, -sp * cy, cp * cy]);
  }

  function draw(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    const still = reduceMotion.matches;

    const target = still ? 0 : scrollMorph();
    morph = still ? target : lerp(morph, target, 1 - Math.exp(-dt * 4));
    const frame = frameAt(morph);

    if (!still) {
      time += dt;
      angle += frame.spin * dt * 0.22;
      // Quando a forma é texto, volta suavemente para ficar de frente.
      const home = Math.round(angle / TAU) * TAU;
      angle = lerp(angle, home, (1 - frame.spin) * (1 - Math.exp(-dt * 3)));
      mouse.x = lerp(mouse.x, mouse.tx, 1 - Math.exp(-dt * 8));
      mouse.y = lerp(mouse.y, mouse.ty, 1 - Math.exp(-dt * 8));
      mouse.on = lerp(mouse.on, mouse.target, 1 - Math.exp(-dt * 5));
      tiltX = lerp(tiltX, mouse.ny * 0.25, 1 - Math.exp(-dt * 3));
      tiltY = lerp(tiltY, mouse.nx * 0.35, 1 - Math.exp(-dt * 3));
      pulse = Math.max(0, pulse - dt * 1.6);
    }

    const unit = Math.min(halfW, halfH);
    gl.uniform1f(uniform.uMorph, morph);
    gl.uniform1f(uniform.uTime, time);
    gl.uniform1f(uniform.uScale, frame.s * unit);
    gl.uniform1f(uniform.uOpacity, frame.o);
    gl.uniform1f(uniform.uNoise, still ? 0 : 1);
    gl.uniform1f(uniform.uPulse, Math.sin(pulse * Math.PI) * pulse);
    gl.uniform3f(uniform.uOffset, frame.x * halfW, frame.y * halfH, 0);
    gl.uniform2f(uniform.uMouse, mouse.x, mouse.y);
    gl.uniform1f(uniform.uMouseOn, still ? 0 : mouse.on);
    gl.uniformMatrix3fv(uniform.uRot, false, rotation(angle + tiltY * frame.spin + 0.4 * frame.spin, tiltX + 0.25 * frame.spin));

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.POINTS, 0, COUNT);

    if (!still && running) requestAnimationFrame(draw);
  }

  function start() {
    if (running || reduceMotion.matches) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(draw);
  }
  function stop() {
    running = false;
  }
  function requestRender() {
    if (reduceMotion.matches) requestAnimationFrame(draw);
    else start();
  }

  function applyMotionPreference() {
    canvas.classList.toggle("is-static", reduceMotion.matches);
    if (reduceMotion.matches) {
      stop();
      requestAnimationFrame(draw);
    } else start();
  }

  resize();
  window.addEventListener("resize", () => {
    resize();
    requestRender();
  });
  window.addEventListener("load", measure);
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
  reduceMotion.addEventListener("change", applyMotionPreference);
  canvas.classList.add("is-ready");
  applyMotionPreference();
})();
