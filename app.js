/*
 * CENA 3D: a rede que conecta tudo ao Pedro.
 * - No centro, a foto. Em volta, núcleos: código, palco, projetos, trajetória e contato.
 * - Pulsos de luz correm pelas conexões até o centro.
 * - A rolagem pilota a câmera (lida em window.story, publicado por story.js):
 *   largada → voo em alta velocidade até a foto → visita a cada núcleo → visão da rede inteira.
 * - Cards de projeto e nós de contato são clicáveis.
 * Sem WebGL, nada aqui roda e a página continua completa.
 */
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

const canvas = document.querySelector(".stage");
const root = document.documentElement;
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
const small = () => window.innerWidth < 760;

const LIME = new THREE.Color("#c5f277");
const VIOLET = new THREE.Color("#7b6dff");
const RED = new THREE.Color("#ff2d2d");
const WHITE = new THREE.Color("#f0f0e9");
const BG = new THREE.Color("#050608");

const story = () => window.story || { index: 0, p: 0, speed: 0, projectFloat: 0 };
const clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b);
const smooth = (t) => t * t * (3 - 2 * t);
const easeIn = (t) => t * t * t;
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

/* ---------- Renderizador ---------- */
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
} catch (error) {
  console.warn("Cena 3D desativada:", error);
  canvas.remove();
  throw error;
}
renderer.setClearColor(0x000000);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small() ? 1.5 : 2));

const scene = new THREE.Scene();
scene.background = BG;
scene.fog = new THREE.FogExp2(BG, 0.0105);
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 700);
scene.add(camera);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.75, 0.5, 0.92);
composer.addPass(bloom);
composer.addPass(new OutputPass());

/* ---------- Texturas de apoio ---------- */
function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.18, "rgba(255,255,255,0.65)");
  grad.addColorStop(0.45, "rgba(255,255,255,0.12)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const GLOW = glowTexture();

function label(title, sub, { color = "#f0f0e9", scale = 1, subColor = "#9a9e93" } = {}) {
  const W = 1024;
  const H = 240;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d");
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  if (sub) {
    g.font = '400 34px "Geist Mono", monospace';
    g.fillStyle = subColor;
    g.fillText(sub.toUpperCase(), W / 2, 62);
  }
  g.font = '600 92px "Geist", Arial, sans-serif';
  g.fillStyle = color;
  g.fillText(title, W / 2, sub ? 170 : 140);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false }),
  );
  sprite.scale.set(4.27 * scale, 1 * scale, 1);
  return sprite;
}

function node(color, size = 0.35, glow = 7) {
  const group = new THREE.Group();
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(size, 24, 16),
    new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(1.6) }),
  );
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: GLOW,
      color,
      transparent: true,
      opacity: 0.7,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  halo.scale.setScalar(size * glow);
  group.add(core, halo);
  group.userData = { core, halo, base: size * glow };
  return group;
}

/* ---------- Conexões e pulsos ---------- */
const curves = [];
const edgeMaterial = new THREE.LineBasicMaterial({
  color: LIME,
  transparent: true,
  opacity: 0.28,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const strongEdge = edgeMaterial.clone();
strongEdge.opacity = 0.5;

function connect(from, to, { bend = 0.18, strong = false, pulses = 1 } = {}) {
  const mid = from.clone().lerp(to, 0.5);
  const lift = mid.clone().normalize().multiplyScalar(from.distanceTo(to) * bend);
  if (!isFinite(lift.x)) lift.set(0, from.distanceTo(to) * bend, 0);
  const curve = new THREE.QuadraticBezierCurve3(from.clone(), mid.add(lift), to.clone());
  const line = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(curve.getPoints(48)),
    strong ? strongEdge : edgeMaterial,
  );
  scene.add(line);
  for (let i = 0; i < pulses; i++) curves.push(curve);
  return curve;
}

/* ---------- Mundo ---------- */
const CORE = V(0, 0, 0);
const HUBS = {
  codigo: V(-30, 8, -22),
  palco: V(31, -6, -26),
  garagem: V(4, 19, -54),
  trajetoria: V(-25, -16, -46),
  contato: V(27, 15, 8),
};
const clickables = [];
const animated = [];

function hubLabel(position, title, sub, offset = 2.4, scale = 1.25) {
  const l = label(title, sub, { color: "#c5f277", scale });
  l.position.copy(position).add(V(0, offset, 0));
  scene.add(l);
  return l;
}

function leaves(center, items, radius, { color = WHITE, size = 0.22, seed = 0 } = {}) {
  const out = [];
  const n = items.length;
  items.forEach((item, i) => {
    // Distribuição de Fibonacci girada para cada núcleo.
    const y = 1 - ((i + 0.5) / n) * 2;
    const r = Math.sqrt(1 - y * y);
    const a = i * 2.39996 + seed;
    const pos = center.clone().add(V(Math.cos(a) * r, y * 0.75, Math.sin(a) * r).multiplyScalar(radius));
    const n3 = node(color, item.size || size);
    n3.position.copy(pos);
    scene.add(n3);
    const l = label(item.title, item.sub, { scale: item.scale || 0.8 });
    l.position.copy(pos).add(V(0, -0.9, 0));
    scene.add(l);
    connect(pos, center, { bend: 0.08 });
    out.push({ node: n3, label: l, pos, item });
  });
  return out;
}

/* Fundo: uma rede distante e poeira. */
function background() {
  const count = small() ? 160 : 280;
  const pts = [];
  for (let i = 0; i < count; i++) {
    const dir = V(Math.random() * 2 - 1, (Math.random() * 2 - 1) * 0.6, Math.random() * 2 - 1).normalize();
    pts.push(dir.multiplyScalar(55 + Math.random() * 110));
  }
  const seg = [];
  pts.forEach((p, i) => {
    const near = pts
      .map((q, j) => ({ j, d: p.distanceToSquared(q) }))
      .filter((o) => o.j !== i)
      .sort((a, b) => a.d - b.d)
      .slice(0, 2);
    near.forEach(({ j }) => seg.push(p, pts[j]));
  });
  const lines = new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(seg),
    new THREE.LineBasicMaterial({ color: "#6f8a4a", transparent: true, opacity: 0.12, depthWrite: false }),
  );
  scene.add(lines);
  const nodes = new THREE.Points(
    new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.PointsMaterial({
      size: 1.1,
      map: GLOW,
      color: "#a9c77a",
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  scene.add(nodes);

  const dust = [];
  for (let i = 0; i < (small() ? 1500 : 3000); i++) {
    dust.push(V((Math.random() - 0.5) * 300, (Math.random() - 0.5) * 160, (Math.random() - 0.5) * 300 - 20));
  }
  scene.add(
    new THREE.Points(
      new THREE.BufferGeometry().setFromPoints(dust),
      new THREE.PointsMaterial({
        size: 0.16,
        color: "#d9dccf",
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
      }),
    ),
  );
}

/* Centro: a foto do Pedro, com anéis e qualidades em órbita. */
let photoMesh;
let traitGroup;
function center(photoTexture) {
  const group = new THREE.Group();
  photoMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 4.4),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { map: { value: photoTexture }, opacity: { value: 1 }, time: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
      fragmentShader: `
        uniform sampler2D map; uniform float opacity; uniform float time; varying vec2 vUv;
        void main(){
          vec2 p = vUv - .5; float d = length(p);
          float mask = smoothstep(.5, .488, d);
          vec2 uv = vec2(.5 + p.x * .78, .56 + p.y * .78);
          vec3 c = texture2D(map, uv).rgb;
          c *= .86;
          float rim = smoothstep(.36, .5, d);
          c = mix(c, vec3(.77,.95,.47) * .8, rim * .25);
          c += vec3(.77,.95,.47) * sin(vUv.y * 420. + time * 4.) * .012;
          gl_FragColor = vec4(c, mask * opacity);
          #include <colorspace_fragment>
        }`,
    }),
  );
  group.add(photoMesh);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(2.26, 0.035, 8, 160),
    new THREE.MeshBasicMaterial({ color: LIME.clone().multiplyScalar(1.8), transparent: true }),
  );
  const ring2 = new THREE.Mesh(
    new THREE.TorusGeometry(2.75, 0.012, 6, 160, Math.PI * 1.4),
    new THREE.MeshBasicMaterial({ color: LIME, transparent: true, opacity: 0.6 }),
  );
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: GLOW,
      color: LIME,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  halo.scale.setScalar(13);
  halo.position.z = -0.2;
  group.add(halo, ring, ring2);
  scene.add(group);

  const name = label("Pedro Picelli", "Perfil · Americana, SP", { color: "#f0f0e9", scale: 1.3 });
  name.position.set(0, -3.4, 0);
  scene.add(name);

  traitGroup = new THREE.Group();
  const traits = ["Curioso", "Criativo", "Aprende rápido", "Visão de negócio", "Calma ao vivo"];
  traits.forEach((t, i) => {
    const a = (i / traits.length) * Math.PI * 2;
    const pos = V(Math.cos(a) * 5.2, Math.sin(a * 2) * 0.8, Math.sin(a) * 5.2);
    const n3 = node(LIME, 0.14, 9);
    n3.position.copy(pos);
    const l = label(t, "qualidade", { scale: 0.62, color: "#c5f277" });
    l.position.copy(pos).add(V(0, 0.62, 0));
    traitGroup.add(n3, l);
  });
  traitGroup.rotation.x = 0.28;
  scene.add(traitGroup);

  animated.push((t, dt) => {
    group.quaternion.copy(camera.quaternion);
    ring2.rotation.z = t * 0.35;
    traitGroup.rotation.y = t * 0.12;
    photoMesh.material.uniforms.time.value = t;
    const d = camera.position.distanceTo(CORE);
    const fade = clamp((d - 1.6) / 3.4);
    photoMesh.material.uniforms.opacity.value = fade;
    ring.material.opacity = fade;
    ring2.material.opacity = fade * 0.6;
    halo.material.opacity = 0.35 * fade;
  });
}

/* Núcleo do código. */
function codeHub() {
  const H = HUBS.codigo;
  const hub = node(LIME, 0.6, 9);
  hub.position.copy(H);
  scene.add(hub);
  hubLabel(H, "Código + IA", "núcleo 01");
  connect(H, CORE, { strong: true, pulses: 6, bend: 0.22 });
  leaves(
    H,
    [
      { title: "Sites", sub: "landing · portfólio" },
      { title: "Aplicativos", sub: "web · full-stack" },
      { title: "IA", sub: "copiloto diário" },
      { title: "React", sub: "interface" },
      { title: "Next.js", sub: "framework" },
      { title: "TypeScript", sub: "linguagem" },
      { title: "Supabase", sub: "dados" },
      { title: "Tailwind", sub: "estilo" },
    ],
    6.2,
    { seed: 0.4 },
  );
}

/* Núcleo do palco: telão animado, feixes de luz e transmissão. */
function stageHub() {
  const H = HUBS.palco;
  hubLabel(H, "Palco · Mídia", "núcleo 02", 4.6);
  connect(H, CORE, { strong: true, pulses: 6, bend: 0.2 });

  // Telão com conteúdo em movimento (como o app que eu faço para a igreja).
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 576;
  const g = c.getContext("2d");
  const screenTex = new THREE.CanvasTexture(c);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  const lines = ["BEM-VINDOS", "CULTO AO VIVO", "LOUVOR", "PALAVRA", "AVISOS DA SEMANA", "ATÉ DOMINGO"];
  let last = -1;
  function drawScreen(t) {
    const i = Math.floor(t / 2.2) % lines.length;
    const local = (t % 2.2) / 2.2;
    const grad = g.createLinearGradient(0, 0, 1024, 576);
    grad.addColorStop(0, "#120f2b");
    grad.addColorStop(1, "#05060a");
    g.fillStyle = grad;
    g.fillRect(0, 0, 1024, 576);
    g.globalAlpha = 0.25;
    for (let k = 0; k < 6; k++) {
      g.fillStyle = k % 2 ? "#7b6dff" : "#c5f277";
      g.beginPath();
      g.arc(512 + Math.sin(t * 0.6 + k) * 380, 288 + Math.cos(t * 0.4 + k * 2) * 200, 120, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = Math.min(1, Math.sin(local * Math.PI) * 2.2);
    g.fillStyle = "#ffffff";
    g.textAlign = "center";
    g.font = '600 92px "Geist", Arial, sans-serif';
    g.fillText(lines[i], 512, 312);
    g.globalAlpha = 1;
    g.font = '400 26px "Geist Mono", monospace';
    g.fillStyle = "rgba(255,255,255,.55)";
    g.fillText("TELÃO · APP PRÓPRIO", 512, 520);
    screenTex.needsUpdate = true;
  }
  drawScreen(0);
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(9.6, 5.4),
    new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }),
  );
  const frame = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 5.8),
    new THREE.MeshBasicMaterial({ color: "#15171c" }),
  );
  frame.position.z = -0.02;
  const screenGroup = new THREE.Group();
  screenGroup.add(frame, screen);
  screenGroup.position.copy(H);
  screenGroup.lookAt(H.clone().add(H.clone().normalize()));
  scene.add(screenGroup);

  // Feixes de luz (moving heads) varrendo o palco.
  const beamMaterial = (color) =>
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: { color: { value: color }, strength: { value: 0.5 } },
      vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vView;
        void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.); vView = normalize(-mv.xyz);
        vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform vec3 color; uniform float strength; varying vec2 vUv; varying vec3 vN; varying vec3 vView;
        void main(){ float edge = pow(abs(dot(vN, vView)), 1.6);
        float a = pow(vUv.y, 1.8) * edge * strength; gl_FragColor = vec4(color * a, a); }`,
    });
  const beams = [];
  const colors = [VIOLET, LIME, WHITE, VIOLET];
  colors.forEach((color, i) => {
    const pivot = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.ConeGeometry(2.4, 16, 40, 1, true), beamMaterial(color));
    cone.position.y = -8;
    pivot.add(cone);
    const lamp = node(color, 0.22, 6);
    pivot.add(lamp);
    pivot.position.copy(H).add(V(-6 + i * 4, 8, -1.5));
    scene.add(pivot);
    beams.push(pivot);
  });

  const media = leaves(
    H.clone().add(V(0, -1, 2)),
    [
      { title: "Telão", sub: "apps que eu desenvolvo" },
      { title: "Iluminação", sub: "palco · cultos" },
      { title: "Transmissão", sub: "ao vivo" },
    ],
    7.4,
    { seed: 1.2, size: 0.28 },
  );
  // Transmissão: nó vermelho que pulsa como o REC.
  const rec = node(RED, 0.3, 9);
  rec.position.copy(media[2].pos);
  scene.add(rec);

  animated.push((t) => {
    const frameIndex = Math.floor(t * 12);
    if (frameIndex !== last) {
      last = frameIndex;
      drawScreen(t);
    }
    beams.forEach((pivot, i) => {
      pivot.rotation.z = Math.sin(t * 0.7 + i * 1.3) * 0.55;
      pivot.rotation.x = Math.cos(t * 0.5 + i) * 0.3 + 0.15;
    });
    const k = 0.6 + Math.abs(Math.sin(t * 3)) * 0.6;
    rec.userData.halo.scale.setScalar(rec.userData.base * k);
  });
}

/* Garagem: projetos em cards 3D clicáveis. */
const cards = [];
function cardTexture(p) {
  const W = 820;
  const H = 1024;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d");
  g.fillStyle = p.color;
  g.fillRect(0, 0, W, H);
  // Grade sutil.
  g.globalAlpha = 0.07;
  g.strokeStyle = p.ink;
  for (let x = 0; x < W; x += 64) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, H);
    g.stroke();
  }
  for (let y = 0; y < H; y += 64) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(W, y);
    g.stroke();
  }
  g.globalAlpha = 1;
  g.fillStyle = p.ink;
  g.font = '400 30px "Geist Mono", monospace';
  g.fillText(p.kind, 56, 90);
  g.textAlign = "right";
  g.fillText(p.num, W - 56, 90);
  g.textAlign = "left";
  let size = 150;
  g.font = `700 ${size}px "Geist", Arial, sans-serif`;
  while (g.measureText(p.title).width > W - 112 && size > 60) {
    size -= 6;
    g.font = `700 ${size}px "Geist", Arial, sans-serif`;
  }
  g.fillText(p.title, 50, 520);
  g.font = '400 36px "Geist", Arial, sans-serif';
  g.fillText(p.line, 56, 590);
  g.font = '400 28px "Geist Mono", monospace';
  let x = 56;
  p.tags.forEach((tag) => {
    const w = g.measureText(tag).width + 36;
    g.strokeStyle = p.ink;
    g.globalAlpha = 0.5;
    g.strokeRect(x, 680, w, 56);
    g.globalAlpha = 1;
    g.fillText(tag, x + 18, 718);
    x += w + 14;
  });
  g.fillText("ABRIR PROJETO", 56, H - 70);
  g.beginPath();
  g.arc(W - 100, H - 80, 44, 0, Math.PI * 2);
  g.lineWidth = 3;
  g.stroke();
  g.font = '400 44px "Geist", Arial, sans-serif';
  g.fillText("↗", W - 115, H - 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function cardPlacement(k) {
  const a = (k - 2) * 0.62;
  const H = HUBS.garagem;
  const normal = V(Math.sin(a), 0, Math.cos(a));
  const pos = H.clone().add(normal.clone().multiplyScalar(10)).add(V(0, Math.sin(k * 1.7) * 0.6, 0));
  return { pos, normal };
}

function garageHub() {
  const H = HUBS.garagem;
  const hub = node(LIME, 0.6, 9);
  hub.position.copy(H);
  scene.add(hub);
  hubLabel(H, "Projetos", "núcleo 03");
  connect(H, CORE, { strong: true, pulses: 6, bend: 0.2 });

  const projects = [...document.querySelectorAll(".project")].map((el) => ({
    title: el.querySelector("h3").textContent.trim(),
    line: el.querySelector(".project-line").textContent.trim(),
    url: el.querySelector("h3 a").href,
    tags: [...el.querySelectorAll("li")].map((li) => li.textContent.trim()),
    kind: el.dataset.kind,
    color: el.dataset.color,
    ink: el.dataset.ink,
    num: el.querySelector(".project-num").textContent.trim(),
  }));

  const side = new THREE.MeshBasicMaterial({ color: "#1a1c18" });
  projects.forEach((p, k) => {
    const { pos, normal } = cardPlacement(k);
    const front = new THREE.MeshBasicMaterial({ map: cardTexture(p), toneMapped: false });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(4, 5, 0.1), [side, side, side, side, front, side]);
    const outline = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(4.12, 5.12, 0.12)),
      new THREE.LineBasicMaterial({ color: LIME.clone().multiplyScalar(2), transparent: true, opacity: 0 }),
    );
    const group = new THREE.Group();
    group.add(mesh, outline);
    group.position.copy(pos);
    group.lookAt(pos.clone().add(normal));
    scene.add(group);
    connect(pos, H, { bend: 0.05 });
    mesh.userData = { url: p.url, kind: "card", index: k, group, outline, front };
    clickables.push(mesh);
    cards.push({ group, mesh, outline, front, normal, base: group.quaternion.clone() });
  });
}

/* Trajetória: uma corrente de setores. */
function careerHub() {
  const H = HUBS.trajetoria;
  const hub = node(VIOLET, 0.55, 9);
  hub.position.copy(H);
  scene.add(hub);
  hubLabel(H, "Trajetória", "núcleo 04");
  connect(H, CORE, { strong: true, pulses: 5, bend: 0.2 });
  const steps = [
    { title: "Etec", sub: "2021 — 2023 · técnico", color: LIME },
    { title: "FAM", sub: "2024 — atual · computação", color: VIOLET },
    { title: "Estágio", sub: "próximo setor", color: WHITE },
  ];
  let prev = null;
  steps.forEach((s, i) => {
    const pos = H.clone().add(V(-6 + i * 6, 3 - i * 1.6, 3 + i * 1.5));
    const n3 = node(s.color, 0.34, 8);
    n3.position.copy(pos);
    scene.add(n3);
    const l = label(s.title, s.sub, { scale: 0.95 });
    l.position.copy(pos).add(V(0, -1.1, 0));
    scene.add(l);
    connect(pos, H, { bend: 0.05 });
    if (prev) connect(prev, pos, { bend: 0.15, strong: true, pulses: 2 });
    prev = pos;
    if (i === 2) {
      animated.push((t) => {
        n3.userData.halo.scale.setScalar(n3.userData.base * (0.7 + Math.abs(Math.sin(t * 2)) * 0.6));
      });
    }
  });
}

/* Contato: nós clicáveis. */
function contactHub() {
  const H = HUBS.contato;
  const hub = node(LIME, 0.6, 9);
  hub.position.copy(H);
  scene.add(hub);
  hubLabel(H, "Contato", "núcleo 05");
  connect(H, CORE, { strong: true, pulses: 6, bend: 0.2 });
  const links = [
    { title: "WhatsApp", sub: "resposta rápida", url: "https://wa.me/5519989767179" },
    { title: "LinkedIn", sub: "/in/pedropicelli", url: "https://www.linkedin.com/in/pedropicelli/" },
    { title: "GitHub", sub: "PedroPicelli7", url: "https://github.com/PedroPicelli7" },
    { title: "E-mail", sub: "escreva para mim", url: "mailto:pedropicelli80@gmail.com" },
  ];
  const made = leaves(H, links.map((l) => ({ ...l, scale: 1, size: 0.34 })), 6, { seed: 2.1, color: LIME });
  made.forEach(({ node: n3, item }) => {
    const hit = new THREE.Mesh(new THREE.SphereGeometry(1.2, 12, 8), new THREE.MeshBasicMaterial({ visible: false }));
    n3.add(hit);
    hit.userData = { url: item.url, kind: "link", node: n3 };
    clickables.push(hit);
  });
}

/* Rastros de velocidade presos à câmera (visão do piloto). */
let streaks;
const STREAKS = 160;
const streakData = [];
function speedStreaks() {
  const positions = new Float32Array(STREAKS * 6);
  const colors = new Float32Array(STREAKS * 6);
  for (let i = 0; i < STREAKS; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 2.5 + Math.random() * 16;
    streakData.push({ x: Math.cos(a) * r, y: Math.sin(a) * r * 0.65, z: -Math.random() * 90 - 2 });
    const tint = Math.random() < 0.3 ? LIME : WHITE;
    colors.set([tint.r, tint.g, tint.b, 0, 0, 0], i * 6);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  streaks = new THREE.LineSegments(
    geometry,
    new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  streaks.frustumCulled = false;
  camera.add(streaks);
}
function updateStreaks(dt, speed) {
  const pos = streaks.geometry.attributes.position.array;
  const len = 0.3 + speed * 14;
  streakData.forEach((s, i) => {
    s.z += dt * (8 + speed * 160);
    if (s.z > -1) {
      s.z = -80 - Math.random() * 20;
      const a = Math.random() * Math.PI * 2;
      const r = 2.5 + Math.random() * 16;
      s.x = Math.cos(a) * r;
      s.y = Math.sin(a) * r * 0.65;
    }
    pos.set([s.x, s.y, s.z, s.x, s.y, s.z - len], i * 6);
  });
  streaks.geometry.attributes.position.needsUpdate = true;
  streaks.material.opacity = Math.min(0.9, speed * 1.1);
}

/* Pulsos de luz que correm até o centro. */
let pulses;
const pulseData = [];
function makePulses() {
  const count = curves.length * 3;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pulseData.push({ c: curves[i % curves.length], t: Math.random(), speed: 0.12 + Math.random() * 0.22 });
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  pulses = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({
      size: 0.7,
      map: GLOW,
      color: LIME.clone().multiplyScalar(1.8),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  pulses.frustumCulled = false;
  scene.add(pulses);
}
const tmp = new THREE.Vector3();
function updatePulses(dt) {
  const arr = pulses.geometry.attributes.position.array;
  pulseData.forEach((p, i) => {
    p.t += dt * p.speed;
    if (p.t > 1) p.t -= 1;
    p.c.getPoint(p.t, tmp);
    arr[i * 3] = tmp.x;
    arr[i * 3 + 1] = tmp.y;
    arr[i * 3 + 2] = tmp.z;
  });
  pulses.geometry.attributes.position.needsUpdate = true;
}

/* ---------- Roteiro da câmera ---------- */
const ORDER = ["largada", "piloto", "quem-sou", "codigo", "palco", "garagem", "trajetoria", "bandeirada"];
const HUB_OF = { codigo: HUBS.codigo, palco: HUBS.palco, trajetoria: HUBS.trajetoria };

function chapterPose(i, p) {
  const id = ORDER[i];
  if (id === "largada") {
    const z = p < 0.62 ? 150 - (p / 0.62) * 10 : 140 - easeIn((p - 0.62) / 0.38) * 44;
    return { pos: V(0, 5 - p * 1.5, z), tgt: V(0, 0, 0), shift: 0 };
  }
  if (id === "piloto") {
    let z;
    let y;
    if (p < 0.72) {
      const q = easeInOut(p / 0.72);
      z = 96 - q * 89.5;
      y = 3.5 - q * 3.2;
    } else {
      const r = easeIn(clamp((p - 0.72) / 0.23));
      z = 6.5 - r * 18.5;
      y = 0.3;
    }
    const pos = V(0, y, z);
    return { pos, tgt: V(0, y * 0.4, z - 50), shift: 0 };
  }
  if (id === "quem-sou") {
    const a = 0.55 + p * 0.45;
    return { pos: V(Math.sin(a) * 12.5, 2 + p * 1.5, Math.cos(a) * 12.5), tgt: CORE.clone(), shift: 0.42 };
  }
  if (id === "garagem") {
    const f = story().projectFloat || 0;
    const k = Math.floor(f);
    const t = f - k;
    const a = cardPlacement(k);
    const b = cardPlacement(Math.min(k + 1, 4));
    const pos = a.pos.clone().lerp(b.pos, t);
    const normal = a.normal.clone().lerp(b.normal, t).normalize();
    const back = small() ? 15 : 8.5;
    return { pos: pos.clone().add(normal.multiplyScalar(back)).add(V(0, 0.8, 0)), tgt: pos, shift: small() ? 0.5 : 0.33 };
  }
  if (id === "bandeirada") {
    return { pos: V(44 - p * 5, 24 - p * 3, 50 - p * 6), tgt: V(2, 2, -18), shift: 0.42 };
  }
  const H = HUB_OF[id];
  const d = H.clone().normalize();
  const side = d.clone().cross(UP).normalize();
  const ang = (p - 0.5) * 0.55;
  const dir = d.multiplyScalar(Math.cos(ang)).add(side.multiplyScalar(Math.sin(ang)));
  const dist = id === "palco" ? 19 : 16;
  return { pos: H.clone().add(dir.multiplyScalar(dist)).add(V(0, 3, 0)), tgt: H.clone(), shift: 0.4 };
}

const T_OUT = 0.95;
const T_IN = 0.12;
function poseAt(index, p) {
  const last = ORDER.length - 1;
  let a = null;
  let b = null;
  let t = 0;
  if (index >= 1 && index < last && p > T_OUT) {
    a = chapterPose(index, T_OUT);
    b = chapterPose(index + 1, T_IN);
    t = (p - T_OUT) / (1 - T_OUT + T_IN);
  } else if (index >= 2 && p < T_IN) {
    a = chapterPose(index - 1, T_OUT);
    b = chapterPose(index, T_IN);
    t = (p + 1 - T_OUT) / (1 - T_OUT + T_IN);
  }
  if (!a) {
    const q = index >= 2 ? clamp(p, T_IN, T_OUT) : p;
    return chapterPose(index, q);
  }
  // Voo em arco entre os núcleos.
  const e = smooth(clamp(t));
  const mid = a.pos.clone().lerp(b.pos, 0.5);
  const lift = mid.clone().normalize().multiplyScalar(a.pos.distanceTo(b.pos) * 0.3).add(V(0, 4, 0));
  const control = mid.add(lift);
  const pos = new THREE.QuadraticBezierCurve3(a.pos, control, b.pos).getPoint(e);
  return {
    pos,
    tgt: a.tgt.clone().lerp(b.tgt, e),
    shift: a.shift + (b.shift - a.shift) * e,
  };
}

/* ---------- Interação ---------- */
const pointer = new THREE.Vector2(-10, -10);
const parallax = { x: 0, y: 0, tx: 0, ty: 0 };
const raycaster = new THREE.Raycaster();
let hovered = null;
let pointerDirty = false;

window.addEventListener(
  "pointermove",
  (e) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
    parallax.tx = pointer.x;
    parallax.ty = pointer.y;
    pointerDirty = e.target.closest("a, button") === null;
    if (!pointerDirty) setHover(null);
  },
  { passive: true },
);

function setHover(obj) {
  if (hovered === obj) return;
  hovered = obj;
  root.classList.toggle("pointer-on-card", !!obj);
}

function pick() {
  if (!pointerDirty) return;
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObjects(clickables, false)[0];
  setHover(hit && hit.distance < 60 ? hit.object : null);
}

window.addEventListener("click", (e) => {
  if (e.target.closest("a, button") || !hovered) return;
  const url = hovered.userData.url;
  if (url.startsWith("mailto:")) window.location.href = url;
  else window.open(url, "_blank", "noopener,noreferrer");
});

/* ---------- Laço principal ---------- */
const camPos = V(0, 5, 150);
const camTgt = V(0, 0, 0);
let camShift = 0;
let time = 0;
let last = performance.now();
let running = true;

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  bloom.resolution.set(w / 2, h / 2);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

function frame(now) {
  if (!running) return;
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  const still = reduce.matches;
  if (!still) time += dt;

  const s = story();
  const pose = poseAt(s.index || 0, s.p || 0);
  const k = still ? 1 : 1 - Math.exp(-dt * 4.5);
  camPos.lerp(pose.pos, k);
  camTgt.lerp(pose.tgt, k);
  camShift += (pose.shift - camShift) * k;

  // Desloca o enquadramento para deixar o texto livre.
  const view = camTgt.clone().sub(camPos);
  const dist = view.length();
  view.normalize();
  const right = view.clone().cross(UP).normalize();
  const up = right.clone().cross(view).normalize();
  const halfH = dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const halfW = halfH * camera.aspect;
  parallax.x += (parallax.tx - parallax.x) * k;
  parallax.y += (parallax.ty - parallax.y) * k;
  const look = camTgt.clone();
  if (camera.aspect >= 1) look.addScaledVector(right, -halfW * camShift);
  else look.addScaledVector(up, -halfH * camShift * 0.85);
  look.addScaledVector(right, parallax.x * halfW * 0.04).addScaledVector(up, parallax.y * halfH * 0.04);
  camera.position.copy(camPos);
  camera.lookAt(look);

  // Velocidade: FOV abre e os rastros aparecem.
  const speed = still ? 0 : clamp((s.speed || 0) / 340);
  const piloting = ORDER[s.index] === "piloto" || (ORDER[s.index] === "largada" && s.p > 0.62);
  const warp = piloting ? Math.max(speed, 0.35) : speed * 0.5;
  const fov = 55 + warp * 22;
  if (Math.abs(camera.fov - fov) > 0.01) {
    camera.fov += (fov - camera.fov) * k;
    camera.updateProjectionMatrix();
  }
  updateStreaks(still ? 0 : dt, warp);
  if (!still) updatePulses(dt);
  animated.forEach((fn) => fn(time, dt));

  // Cards: o da frente acende e se inclina com o mouse.
  const active = Math.round(s.projectFloat || 0);
  cards.forEach((c, i) => {
    const isFront = i === active && ORDER[s.index] === "garagem";
    const isHover = hovered === c.mesh;
    const target = isFront || isHover ? 1 : 0;
    c.outline.material.opacity += (target - c.outline.material.opacity) * k;
    const sc = 1 + (isHover ? 0.05 : 0);
    c.group.scale.lerp(V(sc, sc, sc), k);
    c.front.color.setScalar(0.5 + 0.4 * Math.max(target, 0.15));
    c.group.quaternion.copy(c.base);
    if (isFront) c.group.rotateY(parallax.x * 0.18).rotateX(-parallax.y * 0.12);
  });
  clickables.forEach((obj) => {
    if (obj.userData.kind !== "link") return;
    const n3 = obj.userData.node;
    const sc = hovered === obj ? 1.6 : 1;
    n3.scale.lerp(V(sc, sc, sc), k);
  });

  pick();
  composer.render();
  requestAnimationFrame(frame);
}

/* ---------- Início ---------- */
async function init() {
  if (document.fonts && document.fonts.ready) {
    await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]);
    await Promise.all(
      ['600 92px "Geist"', '700 150px "Geist"', '400 30px "Geist Mono"'].map((f) =>
        document.fonts.load(f).catch(() => null),
      ),
    );
  }
  const photo = await new THREE.TextureLoader().loadAsync("assets/pedro.webp").catch(() => null);
  if (photo) photo.colorSpace = THREE.SRGBColorSpace;

  background();
  center(photo || new THREE.Texture());
  codeHub();
  stageHub();
  garageHub();
  careerHub();
  contactHub();
  // Os núcleos também conversam entre si.
  connect(HUBS.codigo, HUBS.garagem, { bend: 0.1 });
  connect(HUBS.palco, HUBS.contato, { bend: 0.1 });
  connect(HUBS.trajetoria, HUBS.codigo, { bend: 0.1 });
  speedStreaks();
  makePulses();

  resize();
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", () => {
    running = !document.hidden;
    if (running) {
      last = performance.now();
      requestAnimationFrame(frame);
    }
  });
  root.classList.add("webgl");
  canvas.classList.add("is-ready");
  requestAnimationFrame(frame);
}

init().catch((error) => {
  console.warn("Cena 3D desativada:", error);
  root.classList.remove("webgl");
  canvas.remove();
});
