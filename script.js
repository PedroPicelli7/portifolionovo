/* Animações de entrada. Todo o conteúdo permanece acessível sem JavaScript. */
(() => {
  "use strict";
  const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (preference.matches || !("IntersectionObserver" in window)) return;
  const active = new Set();
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        if (!preference.matches && typeof entry.target.animate === "function") {
          const animation = entry.target.animate(
            [
              { opacity: 0, transform: "translateY(24px)" },
              { opacity: 1, transform: "translateY(0)" },
            ],
            { duration: 650, easing: "cubic-bezier(.22,1,.36,1)" },
          );
          active.add(animation);
          animation.onfinish = () => active.delete(animation);
        }
        observer.unobserve(entry.target);
      });
    },
    { threshold: 0.12 },
  );
  document
    .querySelectorAll(
      ".project-card, .section-heading, .about-grid, .skills-grid, .education, .contact-bottom",
    )
    .forEach((element) => observer.observe(element));
  preference.addEventListener("change", () => {
    if (preference.matches) {
      active.forEach((animation) => animation.cancel());
      active.clear();
    }
  });
})();
