(() => {
  "use strict";

  const slides = Array.from(document.querySelectorAll(".slide"));
  if (!slides.length) return;

  const root = document.documentElement;
  const dotsNav = document.getElementById("dots");
  const counterEl = document.getElementById("currentSlide");
  const prevBtn = document.getElementById("prevBtn");
  const nextBtn = document.getElementById("nextBtn");
  const progressFill = document.getElementById("progressFill");
  const scrollHint = document.getElementById("scrollHint");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const wideScreen = window.matchMedia("(min-width: 901px)");

  if ("scrollRestoration" in history) history.scrollRestoration = "manual";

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

  /* ----------------------------------------------------------------
     Geometry is measured only when the layout actually changes, so the
     scroll handler never forces a reflow (that is what made the old
     version stutter on phones).
     ---------------------------------------------------------------- */
  let tops = [];
  let vh = window.innerHeight || 1;
  let maxY = 0;
  let current = -1;

  function measure() {
    vh = window.innerHeight || 1;

    const nextTops = [];
    let tallest = 0;

    slides.forEach((slide) => {
      const rect = slide.getBoundingClientRect();
      nextTops.push(Math.round(rect.top + window.scrollY));
      if (rect.height > tallest) tallest = rect.height;
    });

    tops = nextTops;
    maxY = Math.max(0, Math.round(root.scrollHeight - vh));

    /* Mandatory snapping only feels right while a slide fits the screen.
       A slide taller than the viewport would trap its lower half, so we
       fall back to gentle proximity snapping in that case. */
    root.classList.toggle("snap-loose", tallest > vh * 1.12);
  }

  /* ----------------------------------------------------------------
     Eased scroller: tuned duration, interruptible by any user input.
     ---------------------------------------------------------------- */
  let rafId = 0;

  function easeInOutQuart(t) {
    return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;
  }

  function stopScrolling() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function scrollToY(targetY) {
    stopScrolling();

    const from = window.scrollY;
    const to = Math.max(0, Math.min(maxY, Math.round(targetY)));
    const distance = to - from;

    if (Math.abs(distance) < 1) return;

    if (reduceMotion.matches) {
      window.scrollTo(0, to);
      return;
    }

    /* ~0.5s for a single slide, capped so a long jump never drags */
    const duration = Math.min(880, 440 + (Math.abs(distance) / vh) * 95);
    let start = 0;

    const step = (now) => {
      if (!start) start = now;
      const t = Math.min(1, (now - start) / duration);
      window.scrollTo(0, from + distance * easeInOutQuart(t));
      rafId = t < 1 ? requestAnimationFrame(step) : 0;
    };

    rafId = requestAnimationFrame(step);
  }

  function goTo(index) {
    const target = Math.max(0, Math.min(slides.length - 1, index));
    scrollToY(tops[target]);
  }

  /* ---------- active slide, progress bar, hash ---------- */
  let hashTimer = 0;

  function setActive(index) {
    if (index === current) return;
    current = index;

    slides.forEach((slide, i) => slide.classList.toggle("is-active", i === index));

    dots.forEach((dot, i) => {
      const on = i === index;
      dot.classList.toggle("is-active", on);
      if (on) dot.setAttribute("aria-current", "true");
      else dot.removeAttribute("aria-current");
    });

    if (counterEl) counterEl.textContent = String(index + 1);
    if (prevBtn) prevBtn.disabled = index === 0;
    if (nextBtn) nextBtn.disabled = index === slides.length - 1;

    slides[index].querySelectorAll(".reveal").forEach((el, k) => {
      el.style.setProperty("--rd", `${80 + k * 70}ms`);
    });

    window.clearTimeout(hashTimer);
    hashTimer = window.setTimeout(() => {
      const hash = `#slide-${index + 1}`;
      if (location.hash === hash) return;
      try {
        history.replaceState(null, "", hash);
      } catch (err) {
        /* file:// and some sandboxed previews refuse this */
      }
    }, 180);
  }

  function updateFromScroll() {
    const y = window.scrollY;

    let index = 0;
    if (maxY > 0 && y >= maxY - 2) {
      index = slides.length - 1;
    } else {
      const probe = y + vh * 0.5;
      for (let i = slides.length - 1; i >= 0; i -= 1) {
        if (probe >= tops[i]) {
          index = i;
          break;
        }
      }
    }

    if (index !== current) setActive(index);

    if (progressFill) {
      const ratio = maxY > 0 ? Math.min(1, Math.max(0, y / maxY)) : 0;
      progressFill.style.transform = `scaleX(${ratio.toFixed(4)})`;
    }

    if (scrollHint) scrollHint.classList.toggle("is-scrolled", y > 40);
  }

  let frameQueued = false;
  function onScroll() {
    if (frameQueued) return;
    frameQueued = true;
    requestAnimationFrame(() => {
      frameQueued = false;
      updateFromScroll();
    });
  }

  window.addEventListener("scroll", onScroll, { passive: true });

  /* ---------- re-measure on layout changes ---------- */
  let resizeTimer = 0;
  let lastWidth = window.innerWidth;

  function scheduleMeasure(realign) {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      measure();

      /* A width change (rotation, window resize) can leave us between two
         slides — put the active one back under the topbar. */
      if (realign && current >= 0) window.scrollTo(0, Math.min(maxY, tops[current]));

      updateFromScroll();
    }, 120);
  }

  window.addEventListener("resize", () => {
    const width = window.innerWidth;
    const widthChanged = Math.abs(width - lastWidth) > 2;
    lastWidth = width;

    if (widthChanged) stopScrolling();
    scheduleMeasure(widthChanged);
  }, { passive: true });

  if ("ResizeObserver" in window) {
    const observer = new ResizeObserver(() => scheduleMeasure(false));
    observer.observe(document.getElementById("deck") || document.body);
  }

  /* Images and fonts can grow the slides after the browser has already
     honoured a #slide-N hash, leaving a deep link parked mid-slide. When
     we arrived through a hash, snap back onto that slide's top once the
     final layout is in. */
  window.addEventListener("load", () => {
    const deepLink = /slide-\d+/.test(location.hash);
    scheduleMeasure(deepLink);
  }, { once: true });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => scheduleMeasure(false));
  }

  /* ---------- controls ---------- */
  if (prevBtn) prevBtn.addEventListener("click", () => goTo(current - 1));
  if (nextBtn) nextBtn.addEventListener("click", () => goTo(current + 1));

  document.addEventListener("click", (event) => {
    const link = event.target && event.target.closest && event.target.closest('a[href^="#slide-"]');
    if (!link) return;

    const match = /slide-(\d+)/.exec(link.getAttribute("href"));
    if (!match) return;

    event.preventDefault();
    goTo(parseInt(match[1], 10) - 1);
  });

  /* manual scrolling always wins over our animation */
  ["wheel", "touchstart", "pointerdown"].forEach((type) => {
    window.addEventListener(type, stopScrolling, { passive: true });
  });

  /* ---------- keyboard (RTL aware) ---------- */
  document.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;

    const target = event.target;
    const tag = target && target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (target && target.isContentEditable) return;

    switch (event.key) {
      case "ArrowLeft":
      case "PageDown":
        event.preventDefault();
        goTo(current + 1);
        break;
      case "ArrowRight":
      case "PageUp":
        event.preventDefault();
        goTo(current - 1);
        break;
      case "ArrowDown":
      case "ArrowUp":
        /* on phones the arrows belong to normal page scrolling */
        if (wideScreen.matches) {
          event.preventDefault();
          goTo(current + (event.key === "ArrowDown" ? 1 : -1));
        }
        break;
      case "Home":
        event.preventDefault();
        goTo(0);
        break;
      case "End":
        event.preventDefault();
        goTo(slides.length - 1);
        break;
    }
  });

  /* ---------- marquee: seamless loop, paused while off-screen ---------- */
  const track = document.querySelector(".marquee-track");
  if (track) {
    track.innerHTML += track.innerHTML;

    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          track.style.animationPlayState = entry.isIntersecting ? "running" : "paused";
        });
      }, { rootMargin: "100px 0px" });

      observer.observe(track);
    }
  }

  /* ---------- init ---------- */
  function init() {
    measure();

    const match = /slide-(\d+)/.exec(location.hash);
    const start = match
      ? Math.max(0, Math.min(slides.length - 1, parseInt(match[1], 10) - 1))
      : 0;

    if (start > 0) window.scrollTo(0, Math.min(maxY, tops[start]));

    setActive(start);
    updateFromScroll();
  }

  requestAnimationFrame(init);
})();
