/*
 * CENA 3D: o pódio e o PC.
 * - Abertura: visão de pódio da F1, com a foto no P1, holofotes e confete.
 * - Depois o sistema liga: uma placa-mãe com processador, memória, placa de vídeo,
 *   saídas, SSD e BIOS. Trilhas luminosas (a rede) levam dados do processador a cada peça.
 * - A rolagem pilota a câmera (window.story, publicado por story.js).
 * - Os projetos saem do SSD como cards clicáveis.
 * Sem WebGL, nada aqui roda e a página continua completa.
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

const canvas = document.querySelector(".stage");
const root = document.documentElement;
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
const small = () => window.innerWidth < 760;

const LIME = new THREE.Color("#c5f277");
const VIOLET = new THREE.Color("#9d93ff");
const RED = new THREE.Color("#ff3b3b");
const WHITE = new THREE.Color("#f0f0e9");
const BG = new THREE.Color("#050607");

const story = () => window.story || { index: 0, p: 0, projectFloat: 0 };
const clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b);
const smooth = (t) => t * t * (3 - 2 * t);
const range = (v, a, b) => smooth(clamp((v - a) / (b - a)));
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

/* ---------- Renderizador ---------- */
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small() ? 1.5 : 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.background = BG;
scene.fog = new THREE.FogExp2(BG, 0.011);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.35;

const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 500);
scene.add(camera);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.8, 0.5, 0.88);
composer.addPass(bloom);
composer.addPass(new OutputPass());

scene.add(new THREE.HemisphereLight("#9fb0c8", "#050505", 0.5));
const key = new THREE.DirectionalLight("#ffffff", 1.6);
key.position.set(12, 24, 14);
scene.add(key);
const accent = new THREE.PointLight(LIME, 0, 18, 1.6);
scene.add(accent);

/* ---------- Utilidades ---------- */
function canvasTexture(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}

const GLOW = canvasTexture(128, 128, (g) => {
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.2, "rgba(255,255,255,0.6)");
  grad.addColorStop(0.5, "rgba(255,255,255,0.1)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
});

/* Texto pintado na placa (serigrafia) ou nos chips. */
function silk(text, { w = 4, h = 0.7, size = 64, color = "rgba(240,240,233,.75)", font = "Geist Mono", weight = 400, align = "center" } = {}) {
  const px = 128;
  const tex = canvasTexture(Math.round(w * px), Math.round(h * px), (g, W, H) => {
    g.fillStyle = color;
    g.font = `${weight} ${size}px "${font}", monospace`;
    g.textAlign = align;
    g.textBaseline = "middle";
    const lines = text.split("\n");
    const lh = size * 1.2;
    lines.forEach((line, i) => g.fillText(line, align === "left" ? 8 : W / 2, H / 2 + (i - (lines.length - 1) / 2) * lh));
  });
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),
  );
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

const mat = {
  pcb: null,
  plastic: new THREE.MeshStandardMaterial({ color: "#121417", roughness: 0.55, metalness: 0.1 }),
  plasticLight: new THREE.MeshStandardMaterial({ color: "#1e2126", roughness: 0.5, metalness: 0.15 }),
  metal: new THREE.MeshStandardMaterial({ color: "#8d939b", roughness: 0.32, metalness: 1 }),
  darkMetal: new THREE.MeshStandardMaterial({ color: "#2b3036", roughness: 0.38, metalness: 0.85 }),
  gold: new THREE.MeshStandardMaterial({ color: "#c9a347", roughness: 0.3, metalness: 1 }),
  chip: new THREE.MeshStandardMaterial({ color: "#0b0c0e", roughness: 0.4, metalness: 0.3 }),
};
function box(w, h, d, material, x = 0, y = 0, z = 0, parent = scene) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
/* Luzes de LED que acendem com o boot e com o capítulo ativo. */
const leds = [];
function led(w, h, d, color, x, y, z, group, parent = scene) {
  const m = new THREE.MeshBasicMaterial({ color: color.clone(), toneMapped: false });
  const mesh = box(w, h, d, m, x, y, z, parent);
  leds.push({ mesh, color: color.clone(), group });
  return mesh;
}

/* ---------- Placa-mãe ---------- */
const BOARD = { w: 30, d: 34, cz: 1 };
function motherboard() {
  const W = 2048;
  const H = Math.round((W * BOARD.d) / BOARD.w);
  const rand = mulberry(11);
  const tex = canvasTexture(W, H, (g) => {
    g.fillStyle = "#0b100d";
    g.fillRect(0, 0, W, H);
    // Grade fina e trilhas decorativas.
    g.strokeStyle = "rgba(120,160,90,.06)";
    g.lineWidth = 1;
    for (let x = 0; x < W; x += 32) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, H);
      g.stroke();
    }
    for (let y = 0; y < H; y += 32) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }
    g.lineCap = "round";
    for (let i = 0; i < 260; i++) {
      let x = Math.round((rand() * W) / 16) * 16;
      let y = Math.round((rand() * H) / 16) * 16;
      g.strokeStyle = `rgba(150,190,100,${0.06 + rand() * 0.1})`;
      g.lineWidth = rand() < 0.2 ? 4 : 2;
      g.beginPath();
      g.moveTo(x, y);
      for (let s = 0; s < 3; s++) {
        const len = 40 + rand() * 220;
        const dir = Math.floor(rand() * 4);
        const diag = rand() < 0.35;
        if (dir === 0) x += len;
        if (dir === 1) x -= len;
        if (dir === 2) y += len;
        if (dir === 3) y -= len;
        if (diag) {
          x += 24;
          y += 24;
        }
        g.lineTo(x, y);
      }
      g.stroke();
      g.fillStyle = "rgba(201,163,71,.35)";
      g.beginPath();
      g.arc(x, y, 4, 0, Math.PI * 2);
      g.fill();
    }
    // Furos de fixação.
    [
      [80, 80],
      [W - 80, 80],
      [80, H - 80],
      [W - 80, H - 80],
      [W / 2, H / 2 + 420],
    ].forEach(([x, y]) => {
      g.fillStyle = "#c9a347";
      g.beginPath();
      g.arc(x, y, 26, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#050607";
      g.beginPath();
      g.arc(x, y, 15, 0, Math.PI * 2);
      g.fill();
    });
  });
  mat.pcb = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62, metalness: 0.2 });
  const board = box(BOARD.w, 0.3, BOARD.d, mat.pcb, 0, -0.15, BOARD.cz);
  board.material = [mat.plastic, mat.plastic, mat.pcb, mat.plastic, mat.plastic, mat.plastic];

  const title = silk("PICELLI · BOARD\nREV. 2026 · AMERICANA-SP", { w: 6, h: 1.2, size: 44 });
  title.position.set(9.5, 0.01, 15.5);
  scene.add(title);
}
function mulberry(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- Componentes ---------- */
const SPOTS = {
  cpu: V(0, 0.4, 0),
  ram: V(7.6, 0.9, 0),
  gpu: V(0.5, 1.2, 10.5),
  io: V(-12.6, 1.1, -7),
  ssd: V(-7.5, 0.15, 4.5),
  bios: V(-7.5, 0.2, -9),
};
const fans = [];

function cpu() {
  const g = new THREE.Group();
  scene.add(g);
  box(6.2, 0.25, 6.2, mat.plastic, 0, 0.12, 0, g);
  box(5.2, 0.1, 5.2, mat.gold, 0, 0.27, 0, g);
  const ihsTex = canvasTexture(1024, 1024, (c, W, H) => {
    const grad = c.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, "#c9ced4");
    grad.addColorStop(0.5, "#9aa0a7");
    grad.addColorStop(1, "#c3c8ce");
    c.fillStyle = grad;
    c.fillRect(0, 0, W, H);
    c.fillStyle = "rgba(20,22,24,.82)";
    c.textAlign = "left";
    c.font = '700 150px "Geist", Arial';
    c.fillText("PICELLI", 90, 330);
    c.font = '400 52px "Geist Mono", monospace';
    c.fillText("P1 · DEV CORE · 8C/8T", 96, 440);
    c.fillText("IA · WEB · MÍDIA AO VIVO", 96, 520);
    c.fillText("AMERICANA-SP · 2026", 96, 600);
    c.font = '400 40px "Geist Mono", monospace';
    c.fillStyle = "rgba(20,22,24,.55)";
    c.fillText("SN 07-PP-2026-CC6", 96, 860);
    c.beginPath();
    c.moveTo(80, 900);
    c.lineTo(130, 960);
    c.lineTo(80, 960);
    c.closePath();
    c.fill();
  });
  const ihsTop = new THREE.MeshStandardMaterial({ map: ihsTex, roughness: 0.28, metalness: 1 });
  const ihs = box(4.3, 0.36, 4.3, mat.metal, 0, 0.5, 0, g);
  ihs.material = [mat.metal, mat.metal, ihsTop, mat.metal, mat.metal, mat.metal];
  // Dissipadores dos reguladores (VRM).
  for (let i = 0; i < 4; i++) box(0.2, 0.9, 6, mat.darkMetal, -4 - i * 0.34, 0.45, 0, g);
  box(6, 0.9, 1.2, mat.darkMetal, 0, 0.45, -4.4, g);
  for (let i = 0; i < 12; i++) box(0.12, 0.25, 1.2, mat.darkMetal, -2.8 + i * 0.5, 1.0, -4.4, g);
  led(6, 0.05, 0.08, LIME, 0, 0.92, -3.78, "cpu", g);
  const s = silk("CPU · SOCKET PP1", { w: 4, h: 0.5, size: 40 });
  s.position.set(0, 0.01, 3.6);
  scene.add(s);
}

function ram() {
  const g = new THREE.Group();
  scene.add(g);
  for (let i = 0; i < 4; i++) {
    const x = 6.2 + i * 0.95;
    box(0.5, 0.35, 10, mat.plastic, x, 0.17, 0, g);
    const stick = box(0.24, 2.1, 9.4, mat.darkMetal, x, 1.35, 0, g);
    stick.material = [mat.darkMetal, mat.darkMetal, mat.plasticLight, mat.darkMetal, mat.darkMetal, mat.darkMetal];
    led(0.26, 0.06, 9.4, LIME, x, 2.43, 0, "ram", g);
    const label = silk(`DIMM ${i + 1}`, { w: 1.6, h: 0.4, size: 34 });
    label.rotation.z = Math.PI / 2;
    label.position.set(x, 0.01, 5.6);
    scene.add(label);
  }
}

function gpu() {
  const g = new THREE.Group();
  g.position.copy(SPOTS.gpu);
  scene.add(g);
  box(15, 0.35, 0.7, mat.plastic, 0, -1.02, -1.6, g);
  box(15.5, 1.3, 4.6, mat.plasticLight, 0, 0, 0, g);
  box(15.5, 0.12, 4.6, mat.darkMetal, 0, -0.71, 0, g);
  led(15.5, 0.06, 0.1, LIME, 0, 0.62, 2.31, "gpu", g);
  led(0.1, 0.06, 4.6, LIME, -7.76, 0.62, 0, "gpu", g);
  const bladeGeo = new THREE.BoxGeometry(1.75, 0.04, 0.5);
  [-5, 0, 5].forEach((x) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.09, 10, 48), mat.darkMetal);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, 0.66, 0);
    g.add(ring);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.12, 32), mat.plastic);
    hub.position.set(x, 0.7, 0);
    g.add(hub);
    const fan = new THREE.Group();
    fan.position.set(x, 0.66, 0);
    for (let b = 0; b < 9; b++) {
      const blade = new THREE.Mesh(bladeGeo, mat.chip);
      blade.position.x = 0.95;
      const holder = new THREE.Group();
      holder.rotation.y = (b / 9) * Math.PI * 2;
      blade.rotation.x = 0.35;
      holder.add(blade);
      fan.add(holder);
    }
    g.add(fan);
    fans.push(fan);
  });
  const name = silk("PP · RENDER 16", { w: 4.5, h: 0.6, size: 56, weight: 600, font: "Geist" });
  name.position.set(5.5, 0.67, 1.85);
  g.add(name);
  const s = silk("PCIe x16 · GPU", { w: 4, h: 0.5, size: 40 });
  s.position.set(SPOTS.gpu.x - 4, 0.01, SPOTS.gpu.z - 3.1);
  scene.add(s);
}

/* Saídas: painel traseiro com portas e cabos que levam o sinal para fora da placa. */
function io() {
  const g = new THREE.Group();
  scene.add(g);
  box(1.6, 2.4, 11, mat.darkMetal, -13.6, 1.2, -7, g);
  const ports = [
    { name: "HDMI", z: -10.5, color: LIME, shape: "hdmi" },
    { name: "DMX", z: -7, color: VIOLET, shape: "round" },
    { name: "LIVE", z: -3.5, color: RED, shape: "rj45" },
  ];
  ports.forEach((p) => {
    const y = 1.3;
    if (p.shape === "round") {
      const xlr = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.5, 32), mat.metal);
      xlr.rotation.z = Math.PI / 2;
      xlr.position.set(-12.6, y, p.z);
      g.add(xlr);
    } else {
      box(0.5, p.shape === "hdmi" ? 0.45 : 0.75, p.shape === "hdmi" ? 1.4 : 0.9, mat.metal, -12.6, y, p.z, g);
    }
    led(0.06, 0.12, 0.25, p.color, -12.32, y + 0.55, p.z + 0.4, "io", g);
    box(0.5, 0.5, 0.6, mat.metal, -14.6, y, p.z, g);
    // Cabo saindo da porta e indo para fora da placa.
    const curve = new THREE.CubicBezierCurve3(
      V(-14.4, y, p.z),
      V(-17, y, p.z),
      V(-18, y - 2, p.z * 1.15),
      V(-26, -7, p.z * 1.4),
    );
    const cable = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.16, 10), mat.plastic);
    g.add(cable);
    const glow = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 64, 0.05, 6),
      new THREE.MeshBasicMaterial({ color: p.color.clone(), toneMapped: false, transparent: true }),
    );
    g.add(glow);
    leds.push({ mesh: glow, color: p.color.clone(), group: "io" });
    traces.push({ path: curve, group: "io", reverse: false, color: p.color });
    const label = silk(p.name, { w: 1.4, h: 0.5, size: 44, color: `#${p.color.getHexString()}` });
    label.position.set(-11.6, 0.02, p.z);
    label.rotation.z = Math.PI / 2;
    scene.add(label);
  });
  const s = silk("I/O · SAÍDAS DE SINAL", { w: 4.4, h: 0.5, size: 40 });
  s.position.set(-10.3, 0.01, -0.8);
  scene.add(s);
}

function ssd() {
  const g = new THREE.Group();
  g.position.copy(SPOTS.ssd);
  scene.add(g);
  box(1.6, 0.1, 5.6, mat.plastic, 0, 0, 0, g);
  const tex = canvasTexture(256, 900, (c, W, H) => {
    c.fillStyle = "#15171b";
    c.fillRect(0, 0, W, H);
    c.fillStyle = "#c5f277";
    c.fillRect(0, 0, W, 26);
    c.save();
    c.translate(W / 2, H / 2);
    c.rotate(-Math.PI / 2);
    c.fillStyle = "#f0f0e9";
    c.textAlign = "center";
    c.font = '600 64px "Geist", Arial';
    c.fillText("SSD · PROJETOS", 0, -10);
    c.font = '400 34px "Geist Mono", monospace';
    c.fillStyle = "#9a9e93";
    c.fillText("M.2 NVMe · 5 ARQUIVOS", 0, 50);
    c.restore();
  });
  const top = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, metalness: 0.3 });
  const body = box(1.5, 0.16, 5.2, mat.darkMetal, 0, 0.12, 0, g);
  body.material = [mat.darkMetal, mat.darkMetal, top, mat.darkMetal, mat.darkMetal, mat.darkMetal];
  box(1.5, 0.08, 0.5, mat.gold, 0, 0.05, -2.85, g);
  led(0.08, 0.06, 5.2, LIME, 0.78, 0.22, 0, "ssd", g);
  const s = silk("M.2 · SSD", { w: 2.4, h: 0.5, size: 40 });
  s.position.set(SPOTS.ssd.x, 0.01, SPOTS.ssd.z + 3.4);
  scene.add(s);
}

function bios() {
  const g = new THREE.Group();
  g.position.copy(SPOTS.bios);
  scene.add(g);
  const tex = canvasTexture(512, 512, (c, W, H) => {
    c.fillStyle = "#0e0f11";
    c.fillRect(0, 0, W, H);
    c.fillStyle = "#e4e6df";
    c.font = '600 110px "Geist", Arial';
    c.textAlign = "center";
    c.fillText("BIOS", W / 2, 230);
    c.font = '400 36px "Geist Mono", monospace';
    c.fillStyle = "#9a9e93";
    c.fillText("ETEC → FAM → ?", W / 2, 320);
    c.beginPath();
    c.arc(60, 60, 18, 0, Math.PI * 2);
    c.fill();
  });
  const top = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.2 });
  const chip = box(2.2, 0.3, 2.2, mat.chip, 0, 0.15, 0, g);
  chip.material = [mat.chip, mat.chip, top, mat.chip, mat.chip, mat.chip];
  for (let i = 0; i < 8; i++) {
    box(0.1, 0.06, 0.4, mat.gold, -0.9 + i * 0.26, 0.04, 1.25, g);
    box(0.1, 0.06, 0.4, mat.gold, -0.9 + i * 0.26, 0.04, -1.25, g);
  }
  const battery = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.3, 48), mat.metal);
  battery.position.set(3, 0.15, 0.3);
  g.add(battery);
  led(0.3, 0.06, 0.3, VIOLET, -1.5, 0.3, -1.2, "bios", g);
  const s = silk("BIOS · CMOS", { w: 2.8, h: 0.5, size: 40 });
  s.position.set(SPOTS.bios.x + 1, 0.01, SPOTS.bios.z + 2.2);
  scene.add(s);
}

/* ---------- Trilhas (a rede) e pulsos de dados ---------- */
const traces = [];
const traceMaterials = {};
function bus(group, from, to, lanes = 4, color = LIME) {
  const m = new THREE.MeshBasicMaterial({ color: color.clone(), toneMapped: false, transparent: true, opacity: 0 });
  traceMaterials[group] = traceMaterials[group] || [];
  traceMaterials[group].push(m);
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const horizontalFirst = Math.abs(dx) > Math.abs(dz);
  for (let l = 0; l < lanes; l++) {
    const o = (l - (lanes - 1) / 2) * 0.28;
    const a = from.clone().add(horizontalFirst ? V(0, 0, o) : V(o, 0, 0));
    const b = to.clone().add(horizontalFirst ? V(0, 0, o) : V(o, 0, 0));
    a.y = b.y = 0.03;
    const k = Math.min(Math.abs(dx), Math.abs(dz), 1.4);
    const pts = horizontalFirst
      ? [a, V(b.x - Math.sign(dx) * k, 0.03, a.z), V(b.x, 0.03, a.z + Math.sign(dz) * k), b]
      : [a, V(a.x, 0.03, b.z - Math.sign(dz) * k), V(a.x + Math.sign(dx) * k, 0.03, b.z), b];
    const path = new THREE.CurvePath();
    for (let i = 0; i < pts.length - 1; i++) {
      if (pts[i].distanceTo(pts[i + 1]) > 0.001) path.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
    }
    const tube = new THREE.Mesh(new THREE.TubeGeometry(path, 64, 0.035, 4), m);
    scene.add(tube);
    traces.push({ path, group, color });
  }
}

let pulses;
const pulseData = [];
function makePulses() {
  const perTrace = 3;
  const count = traces.length * perTrace;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  traces.forEach((trace) => {
    for (let i = 0; i < perTrace; i++) pulseData.push({ trace, t: Math.random(), speed: 0.18 + Math.random() * 0.25 });
  });
  pulses = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({
      size: 0.55,
      map: GLOW,
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  pulses.frustumCulled = false;
  scene.add(pulses);
}
const tmp = new THREE.Vector3();
function updatePulses(dt, level) {
  const pos = pulses.geometry.attributes.position.array;
  const col = pulses.geometry.attributes.color.array;
  pulseData.forEach((p, i) => {
    const l = level[p.trace.group] ?? 0;
    p.t = (p.t + dt * p.speed * (0.6 + l)) % 1;
    p.trace.path.getPoint(p.t, tmp);
    pos[i * 3] = tmp.x;
    pos[i * 3 + 1] = tmp.y + 0.03;
    pos[i * 3 + 2] = tmp.z;
    const c = p.trace.color;
    const k = 0.15 + l * 1.6;
    col[i * 3] = c.r * k;
    col[i * 3 + 1] = c.g * k;
    col[i * 3 + 2] = c.b * k;
  });
  pulses.geometry.attributes.position.needsUpdate = true;
  pulses.geometry.attributes.color.needsUpdate = true;
}

/* Rede ao fundo: constelação acima da placa. */
function constellation() {
  const rand = mulberry(3);
  const pts = [];
  for (let i = 0; i < (small() ? 120 : 220); i++) {
    const a = rand() * Math.PI * 2;
    const r = 40 + rand() * 90;
    pts.push(V(Math.cos(a) * r, 8 + rand() * 60, Math.sin(a) * r));
  }
  const seg = [];
  pts.forEach((p, i) => {
    pts
      .map((q, j) => ({ j, d: p.distanceToSquared(q) }))
      .filter((o) => o.j !== i)
      .sort((a, b) => a.d - b.d)
      .slice(0, 2)
      .forEach(({ j }) => seg.push(p, pts[j]));
  });
  scene.add(
    new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(seg),
      new THREE.LineBasicMaterial({ color: "#7d9a55", transparent: true, opacity: 0.14, depthWrite: false }),
    ),
  );
  scene.add(
    new THREE.Points(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.PointsMaterial({
        size: 1.2,
        map: GLOW,
        color: "#b7d68a",
        transparent: true,
        opacity: 0.6,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    ),
  );
}

/* ---------- Pódio ---------- */
const PODIUM = V(0, 0, 46);
let photoMesh;
let confetti;
const confettiData = [];
function podium(photo) {
  const g = new THREE.Group();
  g.position.copy(PODIUM);
  scene.add(g);
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(16, 64),
    new THREE.MeshStandardMaterial({ color: "#0a0b0c", roughness: 0.35, metalness: 0.6 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.001;
  g.add(floor);
  const steps = [
    { n: "2", x: -3.25, h: 1.5 },
    { n: "1", x: 0, h: 2.2 },
    { n: "3", x: 3.25, h: 1 },
  ];
  steps.forEach((s) => {
    const front = new THREE.MeshStandardMaterial({
      map: canvasTexture(512, Math.round((512 * s.h) / 3.2), (c, W, H) => {
        c.fillStyle = "#16181b";
        c.fillRect(0, 0, W, H);
        c.fillStyle = s.n === "1" ? "#c5f277" : "#e4e6df";
        c.font = `700 ${Math.min(H * 0.7, 220)}px "Geist", Arial`;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText(s.n, W / 2, H / 2 + 8);
      }),
      roughness: 0.5,
      metalness: 0.2,
    });
    const block = box(3.2, s.h, 3, mat.plasticLight, s.x, s.h / 2, 0, g);
    block.material = [mat.plasticLight, mat.plasticLight, mat.plasticLight, mat.plasticLight, front, mat.plasticLight];
    led(3.2, 0.05, 0.05, s.n === "1" ? LIME : WHITE, s.x, s.h, 1.5, "podium", g);
  });

  // A foto no P1.
  photoMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 4),
    new THREE.ShaderMaterial({
      transparent: true,
      uniforms: { map: { value: photo }, opacity: { value: 1 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
      fragmentShader: `
        uniform sampler2D map; uniform float opacity; varying vec2 vUv;
        void main(){
          vec2 uv = vec2(.5 + (vUv.x - .5) * .8, .02 + vUv.y);
          vec3 c = texture2D(map, uv).rgb;
          float fade = smoothstep(0., .14, vUv.y);
          gl_FragColor = vec4(c * .9, opacity * fade);
          #include <colorspace_fragment>
        }`,
    }),
  );
  photoMesh.position.set(0, 2.2 + 2, 0);
  g.add(photoMesh);
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: GLOW, color: LIME, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  halo.scale.set(9, 9, 1);
  halo.position.set(0, 4.2, -0.6);
  g.add(halo);
  photoMesh.userData.halo = halo;

  // Holofotes: luz de verdade e o feixe visível.
  const beam = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { strength: { value: 0.32 } },
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vView;
      void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.); vView = normalize(-mv.xyz);
      vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float strength; varying vec2 vUv; varying vec3 vN; varying vec3 vView;
      void main(){ float e = pow(abs(dot(vN, vView)), 1.4); float a = pow(vUv.y, 1.6) * e * strength;
      gl_FragColor = vec4(vec3(1., .98, .92) * a, a); }`,
  });
  [-5, 0, 5].forEach((x, i) => {
    const from = V(x, 14, i === 1 ? -3 : 2);
    const to = V(0, 2.4, 0);
    const spot = new THREE.SpotLight("#fff7e6", i === 1 ? 60 : 35, 30, 0.32, 0.6, 1.4);
    spot.position.copy(from);
    spot.target.position.copy(to);
    g.add(spot, spot.target);
    const len = from.distanceTo(to);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(Math.tan(0.32) * len, len, 32, 1, true), beam);
    const mid = from.clone().lerp(to, 0.5);
    cone.position.copy(mid);
    cone.quaternion.setFromUnitVectors(UP, from.clone().sub(to).normalize());
    g.add(cone);
  });

  // Confete caindo.
  const count = small() ? 160 : 320;
  confetti = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.09, 0.18),
    new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false, transparent: true }),
    count,
  );
  const palette = [LIME, WHITE, VIOLET, LIME];
  for (let i = 0; i < count; i++) {
    confettiData.push({
      x: (Math.random() - 0.5) * 16,
      y: Math.random() * 14,
      z: (Math.random() - 0.5) * 10,
      s: 0.6 + Math.random() * 1.2,
      r: Math.random() * 6,
      w: (Math.random() - 0.5) * 6,
    });
    confetti.setColorAt(i, palette[i % palette.length]);
  }
  confetti.position.copy(PODIUM);
  scene.add(confetti);
}
const dummy = new THREE.Object3D();
function updateConfetti(dt, visible) {
  confetti.visible = visible > 0.01;
  confetti.material.opacity = visible;
  if (!confetti.visible) return;
  confettiData.forEach((c, i) => {
    c.y -= dt * c.s;
    c.r += dt * c.w;
    if (c.y < 0) c.y = 14;
    dummy.position.set(c.x + Math.sin(c.r) * 0.3, c.y, c.z);
    dummy.rotation.set(c.r, c.r * 0.7, c.r * 0.3);
    dummy.updateMatrix();
    confetti.setMatrixAt(i, dummy.matrix);
  });
  confetti.instanceMatrix.needsUpdate = true;
}

/* ---------- Projetos saindo do SSD ---------- */
const cards = [];
const clickables = [];
function cardTexture(p) {
  return canvasTexture(820, 1024, (g, W, H) => {
    g.fillStyle = p.color;
    g.fillRect(0, 0, W, H);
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
    g.font = `700 ${size}px "Geist", Arial`;
    while (g.measureText(p.title).width > W - 112 && size > 60) {
      size -= 6;
      g.font = `700 ${size}px "Geist", Arial`;
    }
    g.fillText(p.title, 50, 520);
    g.font = '400 36px "Geist", Arial';
    g.fillText(p.line, 56, 590);
    g.font = '400 28px "Geist Mono", monospace';
    let x = 56;
    p.tags.forEach((tag) => {
      const w = g.measureText(tag).width + 36;
      g.globalAlpha = 0.5;
      g.strokeStyle = p.ink;
      g.strokeRect(x, 680, w, 56);
      g.globalAlpha = 1;
      g.fillText(tag, x + 18, 718);
      x += w + 14;
    });
    g.fillText("ABRIR PROJETO", 56, H - 70);
    g.lineWidth = 3;
    g.beginPath();
    g.arc(W - 100, H - 80, 44, 0, Math.PI * 2);
    g.stroke();
    g.font = '400 44px "Geist", Arial';
    g.fillText("↗", W - 115, H - 64);
  });
}
function cardSpot(k) {
  return V(-10.4 + k * 5.2, 3.6 + (k % 2) * 0.25, 5.4 + Math.abs(k - 2) * 0.6);
}
function projects() {
  const list = [...document.querySelectorAll(".project")].map((el) => ({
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
  list.forEach((p, k) => {
    const front = new THREE.MeshBasicMaterial({ map: cardTexture(p), transparent: true, toneMapped: false });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(3.2, 4, 0.08), [side, side, side, side, front, side]);
    const outline = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(3.3, 4.1, 0.1)),
      new THREE.LineBasicMaterial({ color: LIME.clone().multiplyScalar(2), transparent: true, opacity: 0, toneMapped: false }),
    );
    const group = new THREE.Group();
    group.add(mesh, outline);
    group.position.copy(cardSpot(k));
    group.rotation.y = (2 - k) * 0.08;
    scene.add(group);
    // Feixe de dados do SSD até o card.
    const curve = new THREE.QuadraticBezierCurve3(SPOTS.ssd.clone().add(V(0, 0.2, 0)), V(group.position.x, 0.4, SPOTS.ssd.z + 0.5), group.position.clone().add(V(0, -2, 0)));
    const beamMat = new THREE.MeshBasicMaterial({ color: LIME.clone(), transparent: true, opacity: 0, toneMapped: false });
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.025, 4), beamMat));
    traces.push({ path: curve, group: "ssd", color: LIME });
    mesh.userData = { url: p.url };
    clickables.push(mesh);
    cards.push({ group, mesh, outline, front, side, beamMat, base: group.rotation.y });
  });
}

/* ---------- Roteiro da câmera ---------- */
const ORDER = ["podio", "cpu", "ram", "gpu", "io", "ssd", "bios", "contato"];
const VIEWS = {
  cpu: { tgt: SPOTS.cpu, from: V(5.5, 8.5, 9.5) },
  ram: { tgt: SPOTS.ram, from: V(7, 8.5, 12.5) },
  gpu: { tgt: SPOTS.gpu, from: V(4, 9, 11.5) },
  io: { tgt: V(-13.5, 0.8, -7), from: V(9, 7.5, 7.5) },
  bios: { tgt: SPOTS.bios, from: V(5, 7, 7) },
};

function chapterPose(i, p) {
  const id = ORDER[i];
  if (id === "podio") {
    const photo = PODIUM.clone().add(V(0, 4.2, 0));
    // Aproxima do P1 e depois sobe por cima do pódio em direção à placa.
    const near = range(p, 0, 0.45);
    const lift = range(p, 0.55, 1);
    const pos = V(0, 4.4 - near * 0.4, PODIUM.z + 15 - near * 6.5);
    pos.lerp(V(0, 22, 30), lift);
    const tgt = photo.clone().lerp(V(0, 0, 2), lift);
    return { pos, tgt, shift: (small() ? 0.3 : 0.18) * (1 - lift) };
  }
  if (id === "ssd") {
    const f = story().projectFloat || 0;
    const k = Math.floor(f);
    const t = f - k;
    const at = cardSpot(k).lerp(cardSpot(Math.min(k + 1, 4)), t);
    const back = small() ? 13 : 7.5;
    return { pos: at.clone().add(V(1.2, 1.4, back)), tgt: at, shift: small() ? 0.14 : 0.34 };
  }
  if (id === "contato") {
    const a = 0.6 + p * 0.35;
    return { pos: V(Math.sin(a) * 34, 24 - p * 2, Math.cos(a) * 34 + 2), tgt: V(-1, 0, 2), shift: small() ? 0.36 : 0.3 };
  }
  const view = VIEWS[id];
  const drift = (p - 0.5) * 2.2;
  const pos = view.tgt.clone().add(view.from).add(V(drift, 0, -drift * 0.5));
  return { pos, tgt: view.tgt.clone(), shift: small() ? 0.4 : 0.36 };
}

const T_OUT = 0.94;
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
  } else if (index >= 1 && p < T_IN) {
    a = chapterPose(index - 1, index - 1 === 0 ? 1 : T_OUT);
    b = chapterPose(index, T_IN);
    t = (p + (index - 1 === 0 ? 0 : 1 - T_OUT)) / (index - 1 === 0 ? T_IN : 1 - T_OUT + T_IN);
  }
  if (!a) return chapterPose(index, index >= 1 ? clamp(p, T_IN, T_OUT) : p);
  const e = smooth(clamp(t));
  const mid = a.pos.clone().lerp(b.pos, 0.5).add(V(0, a.pos.distanceTo(b.pos) * 0.25, 0));
  return {
    pos: new THREE.QuadraticBezierCurve3(a.pos, mid, b.pos).getPoint(e),
    tgt: a.tgt.clone().lerp(b.tgt, e),
    shift: a.shift + (b.shift - a.shift) * e,
  };
}

/* ---------- Interação ---------- */
const pointer = new THREE.Vector2(-10, -10);
const parallax = { x: 0, y: 0, tx: 0, ty: 0 };
const raycaster = new THREE.Raycaster();
let hovered = null;
let pointerActive = false;
window.addEventListener(
  "pointermove",
  (e) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
    if (e.pointerType === "mouse") {
      parallax.tx = pointer.x;
      parallax.ty = pointer.y;
    }
    // Só a área "vazia" da tela fala com a cena; textos e links têm prioridade.
    pointerActive = !e.target.closest("a, button, .project, .panel, .garage-head, .topbar, .index");
    if (!pointerActive) setHover(null);
  },
  { passive: true },
);
function setHover(obj) {
  if (hovered === obj) return;
  hovered = obj;
  root.classList.toggle("pointer-on-card", !!obj);
}
function pick() {
  if (!pointerActive || ORDER[story().index] !== "ssd") return setHover(null);
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObjects(clickables, false)[0];
  setHover(hit ? hit.object : null);
}
window.addEventListener("click", (e) => {
  if (!hovered || e.target.closest("a, button")) return;
  window.open(hovered.userData.url, "_blank", "noopener,noreferrer");
});

/* ---------- Laço principal ---------- */
const camPos = V(0, 4.4, PODIUM.z + 15);
const camTgt = PODIUM.clone().add(V(0, 4.2, 0));
let camShift = 0;
let time = 0;
let last = performance.now();
let running = true;
const level = {};
const GROUP_OF = { cpu: "cpu", ram: "ram", gpu: "gpu", io: "io", ssd: "ssd", bios: "bios" };

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  bloom.resolution.set(w / 2, h / 2);
  camera.aspect = w / h;
  camera.fov = camera.aspect < 0.8 ? 58 : 42;
  camera.updateProjectionMatrix();
}

function frame(now) {
  if (!running) return;
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  const still = reduce.matches;
  if (!still) time += dt;
  const s = story();
  const id = ORDER[s.index] || "podio";

  // Câmera com inércia.
  const pose = poseAt(s.index || 0, s.p || 0);
  const k = still ? 1 : 1 - Math.exp(-dt * 4);
  camPos.lerp(pose.pos, k);
  camTgt.lerp(pose.tgt, k);
  camShift += (pose.shift - camShift) * k;
  parallax.x += (parallax.tx - parallax.x) * k;
  parallax.y += (parallax.ty - parallax.y) * k;
  const view = camTgt.clone().sub(camPos);
  const dist = view.length();
  view.normalize();
  const right = view.clone().cross(UP).normalize();
  const up = right.clone().cross(view).normalize();
  const halfH = dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const halfW = halfH * camera.aspect;
  const look = camTgt.clone();
  // Desloca o enquadramento para deixar o texto livre: à esquerda no desktop, embaixo no celular.
  if (camera.aspect >= 0.8) look.addScaledVector(right, -halfW * camShift);
  else look.addScaledVector(up, -halfH * camShift);
  camera.position.copy(camPos).addScaledVector(right, parallax.x * 0.5).addScaledVector(up, parallax.y * 0.3);
  camera.lookAt(look);

  // Boot: a placa acende no fim do pódio.
  const boot = s.index > 0 ? 1 : range(s.p, 0.62, 0.95);
  const focus = GROUP_OF[id];
  Object.keys(GROUP_OF).forEach((g) => {
    const target = boot * (g === focus ? 1 : id === "contato" ? 0.55 : 0.18);
    level[g] = (level[g] ?? 0) + (target - (level[g] ?? 0)) * k;
  });
  level.podium = 1 - range(s.index > 0 ? 1 : s.p, 0.6, 1);

  Object.entries(traceMaterials).forEach(([g, list]) => list.forEach((m) => (m.opacity = 0.12 + level[g] * 0.8)));
  leds.forEach(({ mesh, color, group }) => {
    const l = group === "podium" ? 1 : level[group] ?? 0;
    const pulse = group === "io" && !still ? 0.85 + Math.sin(time * 4) * 0.15 : 1;
    mesh.material.color.copy(color).multiplyScalar((0.08 + l * 1.15) * pulse);
  });
  const spot = focus ? SPOTS[focus] : SPOTS.cpu;
  accent.position.lerp(spot.clone().add(V(0, 4, 2)), k);
  accent.intensity = 40 * boot;

  // Pódio: a foto some quando a câmera sobe.
  photoMesh.material.uniforms.opacity.value = level.podium;
  photoMesh.userData.halo.material.opacity = 0.22 * level.podium;
  if (!still) {
    fans.forEach((f, i) => (f.rotation.y -= dt * (2 + (level.gpu || 0) * 10) * (i % 2 ? 1 : 1.1)));
    updateConfetti(dt, level.podium);
    updatePulses(dt, level);
  } else {
    updateConfetti(0, 0);
    updatePulses(0, level);
  }

  // Cards: só aparecem no capítulo de projetos; o da frente acende.
  const showCards = id === "ssd" ? 1 : 0;
  const active = Math.round(s.projectFloat || 0);
  cards.forEach((c, i) => {
    const vis = (c.visible = (c.visible ?? 0) + (showCards - (c.visible ?? 0)) * k);
    c.group.visible = vis > 0.01;
    c.front.opacity = vis;
    c.side.opacity = vis;
    c.beamMat.opacity = vis * (i === active ? 0.9 : 0.3);
    const front = i === active && id === "ssd";
    const lit = front || hovered === c.mesh ? 1 : 0;
    c.outline.material.opacity += (lit * vis - c.outline.material.opacity) * k;
    c.front.color.setScalar(0.55 + 0.45 * Math.max(lit, 0.2));
    c.group.position.y = cardSpot(i).y + (1 - vis) * -2.5 + (still ? 0 : Math.sin(time * 1.2 + i) * 0.06);
    c.group.rotation.y = c.base + (front ? parallax.x * 0.15 : 0);
    c.group.rotation.x = front ? -parallax.y * 0.1 : 0;
    const sc = hovered === c.mesh ? 1.04 : 1;
    c.group.scale.lerp(V(sc, sc, sc), k);
  });

  pick();
  composer.render();
  requestAnimationFrame(frame);
}

/* ---------- Início ---------- */
async function init() {
  if (document.fonts && document.fonts.load) {
    await Promise.race([
      Promise.all(['700 150px "Geist"', '600 64px "Geist"', '400 40px "Geist Mono"'].map((f) => document.fonts.load(f).catch(() => null))),
      new Promise((r) => setTimeout(r, 2000)),
    ]);
  }
  const photo = await new THREE.TextureLoader().loadAsync("assets/pedro.webp").catch(() => new THREE.Texture());
  photo.colorSpace = THREE.SRGBColorSpace;

  constellation();
  motherboard();
  cpu();
  ram();
  gpu();
  io();
  ssd();
  bios();
  // Barramentos saindo do processador para cada peça.
  bus("ram", V(2.2, 0, 0), V(6, 0, 0.0), 5);
  bus("gpu", V(0.5, 0, 2.2), V(0.5, 0, 8.6), 6);
  bus("ssd", V(-2.2, 0, 1.4), V(-7.5, 0, 4.5 - 2.9), 4);
  bus("io", V(-2.2, 0, -1.4), V(-12.2, 0, -7), 4);
  bus("bios", V(-1.2, 0, -2.2), V(-6.4, 0, -9), 3, VIOLET);
  podium(photo);
  projects();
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
  document.dispatchEvent(new Event("scene:ready"));
  canvas.classList.add("is-ready");
  requestAnimationFrame(frame);
}

init().catch((error) => {
  console.warn("Cena 3D desativada:", error);
  root.classList.remove("webgl");
  canvas.remove();
});
