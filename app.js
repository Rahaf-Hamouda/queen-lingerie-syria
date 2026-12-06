(() => {
  "use strict";

  const slides = Array.from(document.querySelectorAll(".slide"));
  const dotsNav = document.getElementById("dots");
  const counterEl = document.getElementById("currentSlide");
  const prevBtn = document.getElementById("prevBtn");
  const nextBtn = document.getElementById("nextBtn");
  const printBtn = document.getElementById("printBtn");
  const progressFill = document.getElementById("progressFill");
  let current = 0;

  /* ---------- build heart dots ---------- */
  const heartPath = "M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z";

  slides.forEach((slide, i) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "dot";
    btn.dataset.label = slide.dataset.title || `الشريحة ${i + 1}`;
    btn.setAttribute("aria-label", `الانتقال إلى ${btn.dataset.label}`);
    btn.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${heartPath}"/></svg>`;
    btn.addEventListener("click", () => goTo(i));
    dotsNav.appendChild(btn);
  });

  const dots = Array.from(dotsNav.children);

  /* ---------- state ---------- */
  function applyStagger(slide) {
    slide.querySelectorAll(".reveal").forEach((el, k) => {
      el.style.setProperty("--rd", `${120 + k * 85}ms`);
    });
  }

  function setActive(i) {
    if (i === current && slides[i].classList.contains("is-active")) return;
    current = i;
    slides.forEach((s, j) => s.classList.toggle("is-active", j === i));
    dots.forEach((d, j) => {
      d.classList.toggle("is-active", j === i);
      if (j === i) d.setAttribute("aria-current", "true");
      else d.removeAttribute("aria-current");
    });
    counterEl.textContent = String(i + 1);
    prevBtn.disabled = i === 0;
    nextBtn.disabled = i === slides.length - 1;
    applyStagger(slides[i]);
    history.replaceState(null, "", `#slide-${i + 1}`);
  }

  function goTo(i) {
    const target = Math.max(0, Math.min(slides.length - 1, i));
    slides[target].scrollIntoView({ behavior: "smooth", block: "start" });
  }

  prevBtn.addEventListener("click", () => goTo(current - 1));
  nextBtn.addEventListener("click", () => goTo(current + 1));
  printBtn.addEventListener("click", () => window.print());

  /* ---------- active slide by scroll position ---------- */
  let ticking = false;

  function updateFromScroll() {
    ticking = false;

    const mid = window.scrollY + window.innerHeight * 0.5;
    let best = 0;
    let bestDist = Infinity;

    slides.forEach((s, i) => {
      const top = s.offsetTop;
      const bottom = top + s.offsetHeight;
      if (mid >= top && mid < bottom) {
        best = i;
        bestDist = 0;
      } else {
        const d = Math.min(Math.abs(mid - top), Math.abs(mid - bottom));
        if (bestDist !== 0 && d < bestDist) {
          bestDist = d;
          best = i;
        }
      }
    });

    if (best !== current) setActive(best);

    const max = document.documentElement.scrollHeight - window.innerHeight;
    progressFill.style.width = `${max > 0 ? Math.min(100, (window.scrollY / max) * 100) : 0}%`;
  }

  function requestUpdate() {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(updateFromScroll);
    }
  }

  window.addEventListener("scroll", requestUpdate, { passive: true });
  window.addEventListener("resize", requestUpdate);

  /* ---------- keyboard (RTL aware) ---------- */
  document.addEventListener("keydown", (e) => {
    const tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

    switch (e.key) {
      case "ArrowLeft":
      case "PageDown":
        e.preventDefault();
        goTo(current + 1);
        break;
      case "ArrowRight":
      case "PageUp":
        e.preventDefault();
        goTo(current - 1);
        break;
      case "ArrowDown":
      case "ArrowUp":
        if (window.matchMedia("(min-width: 901px)").matches) {
          e.preventDefault();
          goTo(current + (e.key === "ArrowDown" ? 1 : -1));
        }
        break;
      case "Home":
        e.preventDefault();
        goTo(0);
        break;
      case "End":
        e.preventDefault();
        goTo(slides.length - 1);
        break;
    }
  });

  /* ---------- marquee: duplicate track for seamless loop ---------- */
  const track = document.querySelector(".marquee-track");
  if (track) track.innerHTML += track.innerHTML;

  /* ---------- init ---------- */
  const hashMatch = location.hash.match(/slide-(\d+)/);
  const startIdx = Math.max(0, Math.min(slides.length - 1, hashMatch ? parseInt(hashMatch[1], 10) - 1 : 0));

  requestAnimationFrame(() => {
    if (startIdx > 0) window.scrollTo({ top: slides[startIdx].offsetTop, behavior: "auto" });
    setActive(startIdx);
    updateFromScroll();
  });
})();
