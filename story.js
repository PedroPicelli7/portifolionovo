/*
 * ROTEIRO: lê a rolagem e conta a história.
 * - Calcula o capítulo atual e o progresso dentro dele (0 a 1).
 * - Mostra os textos marcados com data-show="início,fim".
 * - Acende as luzes de largada, atualiza o painel de onboard e o projeto da frente.
 * Publica o estado em window.story para a cena 3D (app.js).
 * Funciona sem a cena 3D: o conteúdo continua legível.
 */
(() => {
  "use strict";

  const chapters = [...document.querySelectorAll(".chapter")];
  const shows = chapters.map((chapter) =>
    [...chapter.querySelectorAll("[data-show]")].map((el) => {
      const [a, b] = el.dataset.show.split(",").map(Number);
      return { el, a, b };
    }),
  );
  const lights = [...document.querySelectorAll(".lights span")];
  const projects = [...document.querySelectorAll(".project")];
  const lapLinks = [...document.querySelectorAll(".lap a")];
  const bars = [...document.querySelectorAll(".bar")];
  bars.forEach((bar) => bar.style.setProperty("--v", `${bar.dataset.value}%`));

  const hud = {};
  document.querySelectorAll("[data-hud]").forEach((el) => (hud[el.dataset.hud] = el));
  const rpmLeds = hud.rpm ? [...hud.rpm.children] : [];

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

  const story = {
    index: 0,
    p: 0,
    progress: 0,
    speed: 0,
    project: 0,
    projectFloat: 0,
    chapters: chapters.map((c) => c.id),
  };
  window.story = story;

  let tops = [];
  let lens = [];
  function measure() {
    tops = chapters.map((c) => c.getBoundingClientRect().top + window.scrollY);
    lens = chapters.map((c) => Math.max(c.offsetHeight - window.innerHeight, 1));
  }

  const clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b);
  const smooth = (a, b, v) => {
    const t = clamp((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  };

  /* Garagem: segura cada projeto um tempo e troca com suavidade. */
  function projectAt(p) {
    const n = projects.length;
    const raw = clamp((p - 0.08) / 0.82) * (n - 1);
    const i = Math.floor(raw);
    return Math.min(i + smooth(0.35, 0.75, raw - i), n - 1);
  }

  function update() {
    const y = window.scrollY;
    let index = 0;
    for (let i = 0; i < chapters.length; i++) if (y >= tops[i] - 1) index = i;
    const p = clamp((y - tops[index]) / lens[index]);
    story.index = index;
    story.p = p;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    story.progress = max > 0 ? clamp(y / max) : 0;

    // Textos de todos os capítulos (os vizinhos precisam apagar ao sair).
    chapters.forEach((_, ci) => {
      const local = ci === index ? p : ci < index ? 1.01 : -0.01;
      shows[ci].forEach(({ el, a, b }) => {
        const on = local >= a && (local <= b || (b >= 1 && local >= 1 && ci === chapters.length - 1));
        el.classList.toggle("on", on && ci === index);
      });
    });

    // Luzes de largada: acendem uma a uma e apagam juntas.
    const lp = index === 0 ? p : 1;
    lights.forEach((light, i) => light.classList.toggle("on", lp >= 0.1 + i * 0.1 && lp < 0.64));

    // Projeto da frente.
    const gi = story.chapters.indexOf("garagem");
    story.projectFloat = index < gi ? 0 : index > gi ? projects.length - 1 : projectAt(p);
    const active = Math.round(story.projectFloat);
    if (active !== story.project || !projects[active].classList.contains("is-active")) {
      story.project = active;
      projects.forEach((el, i) => el.classList.toggle("is-active", i === active));
    }

    // Painel e linha do tempo.
    if (hud.sector) hud.sector.textContent = String(index + 1).padStart(2, "0");
    if (hud.name) hud.name.textContent = chapters[index].dataset.name;
    if (hud.lap) hud.lap.style.height = `${story.progress * 100}%`;
    lapLinks.forEach((a, i) => a.classList.toggle("is-current", i === index));
  }

  /* Velocidade: vem da rapidez da rolagem, com inércia, e tem um piso na pista. */
  let lastY = window.scrollY;
  let lastT = performance.now();
  let velocity = 0;
  let shown = 0;
  const startTime = performance.now();

  function tick(now) {
    const dt = Math.min((now - lastT) / 1000, 0.1) || 0.016;
    const dy = Math.abs(window.scrollY - lastY);
    lastY = window.scrollY;
    lastT = now;
    const instant = dy / dt / window.innerHeight; // telas por segundo
    velocity += (instant - velocity) * (1 - Math.exp(-dt * 6));

    // Piso de velocidade só na reta do piloto; nos núcleos o carro pode parar.
    const pilot = story.chapters[story.index] === "piloto" || (story.index === 0 && story.p > 0.64);
    const floor = pilot ? 120 : 0;
    const target = Math.min(floor + velocity * 260, 342);
    shown += (target - shown) * (1 - Math.exp(-dt * 4));
    story.speed = shown;

    if (hud.speed) hud.speed.textContent = Math.round(shown);
    if (hud.gear) {
      const gear = shown < 4 ? "N" : String(Math.min(8, 1 + Math.floor(shown / 42)));
      hud.gear.textContent = gear;
      const inGear = (shown % 42) / 42;
      const lit = shown < 4 ? 0 : Math.round(inGear * rpmLeds.length);
      rpmLeds.forEach((led, i) => led.classList.toggle("on", i < lit));
    }
    if (hud.drs) {
      const open = shown > 250;
      hud.drs.textContent = open ? "OPEN" : "OFF";
      hud.drs.classList.toggle("open", open);
    }
    if (hud.timecode) {
      const s = Math.floor((now - startTime) / 1000);
      const pad = (v) => String(v).padStart(2, "0");
      hud.timecode.textContent = `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
    }
    requestAnimationFrame(tick);
  }

  measure();
  update();
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", () => {
    measure();
    update();
  });
  window.addEventListener("load", () => {
    measure();
    update();
  });
  requestAnimationFrame(tick);
  if (reduce.matches) document.documentElement.classList.add("reduced");
})();
