// Kleine Bewegungen für Knöpfe: eine Welle beim Tippen und ein kurzes Aufploppen.
(function () {
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)"); // wer weniger Bewegung will, bekommt keine
  const TARGETS = ".btn, .chip, .mood, .seg button, .icon-btn, .help-btn";

  document.addEventListener("pointerdown", ev => {
    const b = ev.target.closest && ev.target.closest(TARGETS);
    if (!b || b.disabled || calm.matches) return;
    const r = b.getBoundingClientRect(), size = Math.max(r.width, r.height) * 2;
    const wave = document.createElement("span");
    wave.className = "ripple";
    wave.setAttribute("aria-hidden", "true");
    wave.style.width = wave.style.height = size + "px";
    wave.style.left = (ev.clientX - r.left - size / 2) + "px";
    wave.style.top = (ev.clientY - r.top - size / 2) + "px";
    b.appendChild(wave);
    setTimeout(() => wave.remove(), 600);
  });

  document.addEventListener("click", ev => {
    const b = ev.target.closest && ev.target.closest(".mood, .chip, .seg button, .stepper .icon-btn");
    if (!b || calm.matches) return;
    b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop");
    setTimeout(() => b.classList.remove("pop"), 400);
  });
})();
