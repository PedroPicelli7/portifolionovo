/*
 * ROTEIRO: lê a rolagem e conta a história.
 * - Calcula o capítulo atual e o progresso dentro dele (0 a 1).
 * - Mostra os textos marcados com data-show="início,fim".
 * - Atualiza a barra de progresso, o índice e o projeto da frente.
 * Publica o estado em window.story para a cena 3D (app.js).
 * Sem a cena 3D, o conteúdo continua legível.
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
  const projects = [...document.querySelectorAll(".project")];
  const indexLinks = [...document.querySelectorAll(".index a")];
  const bar = document.querySelector('[data-ui="progress"]');

  const story = {
    index: 0,
    p: 0,
    progress: 0,
    project: -1,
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

  /* Projetos: segura cada um por um tempo e troca com suavidade. */
  function projectAt(p) {
    const n = projects.length;
    const raw = clamp((p - 0.1) / 0.78) * (n - 1);
    const i = Math.floor(raw);
    return Math.min(i + smooth(0.4, 0.8, raw - i), n - 1);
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

    shows.forEach((list, ci) => {
      list.forEach(({ el, a, b }) => {
        el.classList.toggle("on", ci === index && p >= a && p <= b);
      });
    });

    const si = story.chapters.indexOf("ssd");
    story.projectFloat = index < si ? 0 : index > si ? projects.length - 1 : projectAt(p);
    const active = Math.round(story.projectFloat);
    if (active !== story.project) {
      story.project = active;
      projects.forEach((el, i) => {
        const on = i === active;
        el.classList.toggle("is-active", on);
        // Só o projeto visível entra na ordem do teclado quando a cena 3D está ativa.
        el.querySelector("a").tabIndex = !document.documentElement.classList.contains("webgl") || on ? 0 : -1;
      });
    }

    if (bar) bar.style.transform = `scaleX(${story.progress})`;
    indexLinks.forEach((a, i) => {
      const on = i === index;
      a.classList.toggle("is-current", on);
      if (on) a.setAttribute("aria-current", "step");
      else a.removeAttribute("aria-current");
    });
  }

  /* Com teclado: ao focar um projeto oculto, rola até ele. */
  projects.forEach((el, i) => {
    el.addEventListener("focusin", () => {
      if (!document.documentElement.classList.contains("webgl")) return;
      const si = story.chapters.indexOf("ssd");
      const n = projects.length;
      const p = 0.1 + (i / (n - 1)) * 0.78;
      window.scrollTo(0, tops[si] + lens[si] * p);
    });
  });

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
  // A cena 3D avisa quando ficou pronta: reaplica o estado dos projetos.
  document.addEventListener("scene:ready", () => {
    story.project = -1;
    update();
  });
})();
