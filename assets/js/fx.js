/**
 * Gideons 2.0 – Dynamics & Interactivity FX Engine
 * Vanilla ES6, zero dependencies, 60fps-optimized, prefers-reduced-motion aware.
 * Complements assets/js/main.js without duplicating theme, filter, or reveal logic.
 */
(() => {
  "use strict";

  const root = document.documentElement;
  const reducedMotionQuery =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointerQuery =
    window.matchMedia &&
    window.matchMedia("(hover: hover) and (pointer: fine)");

  const prefersReducedMotion = Boolean(
    reducedMotionQuery && reducedMotionQuery.matches
  );
  const isFinePointer = Boolean(finePointerQuery && finePointerQuery.matches);

  const clamp = (val, min, max) => Math.min(Math.max(val, min), max);
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));

  function getCurrentTheme() {
    const explicit = root.getAttribute("data-theme");
    if (explicit === "dark" || explicit === "light") return explicit;
    return window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }

  /* =========================================================================
     1. Reduced Motion Handling & Staggered Reveal Choreography
     ========================================================================= */
  function initReveals() {
    const revealEls = Array.from(document.querySelectorAll(".reveal"));
    if (revealEls.length === 0) return;

    if (prefersReducedMotion) {
      revealEls.forEach((el) => {
        el.style.setProperty("--reveal-delay", "0ms");
        el.classList.add("is-visible");
      });
      return;
    }

    // Group sibling .reveal elements by parent container for wave choreography
    const groups = new Map();
    revealEls.forEach((el) => {
      const parent = el.parentElement;
      if (!parent) return;
      if (!groups.has(parent)) groups.set(parent, []);
      groups.get(parent).push(el);
    });

    groups.forEach((children) => {
      if (children.length <= 1) return;
      children.forEach((el, index) => {
        const delay = Math.min(index * 65, 420);
        el.style.setProperty("--reveal-delay", `${delay}ms`);
      });
    });
  }

  /* =========================================================================
     2. Scroll Progress Bar (.fx-scroll-progress)
     ========================================================================= */
  function initScrollProgress() {
    const bar = document.querySelector(".fx-scroll-progress");
    if (!bar) return;

    let rafId = null;

    const update = () => {
      rafId = null;
      const scrollable = root.scrollHeight - window.innerHeight;
      const progress =
        scrollable > 0 ? clamp(window.scrollY / scrollable, 0, 1) : 0;
      const value = progress.toFixed(4);
      bar.style.setProperty("--scroll-p", value);
      root.style.setProperty("--scroll-p", value);
    };

    const schedule = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
  }

  /* =========================================================================
     3. Animated Stat Counters ([data-count-to])
     ========================================================================= */
  function initStatCounters() {
    const counters = Array.from(document.querySelectorAll("[data-count-to]"));
    if (counters.length === 0) return;

    const formatValue = (value, decimals, prefix, suffix) => {
      const formatted =
        decimals > 0 ? value.toFixed(decimals) : String(Math.round(value));
      return `${prefix}${formatted}${suffix}`;
    };

    const parseCounter = (el) => {
      const raw = el.getAttribute("data-count-to") || "0";
      const target = parseFloat(raw);
      if (Number.isNaN(target)) return null;
      const decimalPart = raw.includes(".") ? raw.split(".")[1].length : 0;
      const decimals = el.hasAttribute("data-count-decimals")
        ? parseInt(el.getAttribute("data-count-decimals"), 10) || 0
        : decimalPart;
      const prefix = el.getAttribute("data-count-prefix") || "";
      const suffix = el.getAttribute("data-count-suffix") || "";
      return { target, decimals, prefix, suffix };
    };

    if (prefersReducedMotion || !("IntersectionObserver" in window)) {
      counters.forEach((el) => {
        const cfg = parseCounter(el);
        if (!cfg) return;
        el.textContent = formatValue(
          cfg.target,
          cfg.decimals,
          cfg.prefix,
          cfg.suffix
        );
      });
      return;
    }

    const DURATION = 1100;

    const animateCounter = (el) => {
      const cfg = parseCounter(el);
      if (!cfg) return;
      const startTime = performance.now();

      const step = (now) => {
        const elapsed = now - startTime;
        const progress = clamp(elapsed / DURATION, 0, 1);
        const current = cfg.target * easeOutExpo(progress);
        el.textContent = formatValue(
          current,
          cfg.decimals,
          cfg.prefix,
          cfg.suffix
        );

        if (progress < 1) {
          window.requestAnimationFrame(step);
        } else {
          el.textContent = formatValue(
            cfg.target,
            cfg.decimals,
            cfg.prefix,
            cfg.suffix
          );
        }
      };

      window.requestAnimationFrame(step);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          observer.unobserve(entry.target);
          animateCounter(entry.target);
        });
      },
      { threshold: 0.25 }
    );

    counters.forEach((el) => observer.observe(el));
  }

  /* =========================================================================
     4. Realistic Ambient Light-Dust & Bokeh Canvas (#fx-ambient-canvas)
     ========================================================================= */
  function initAmbientCanvas() {
    if (prefersReducedMotion) return;
    const canvas = document.getElementById("fx-ambient-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const PALETTES = {
      light: {
        dust: [
          [200, 90, 50], // warm terracotta
          [214, 148, 56], // sunlit amber
          [232, 182, 88], // warm gold
          [184, 114, 68], // burnished ochre
        ],
        bokeh: [
          [228, 168, 86], // soft gold
          [210, 118, 68], // warm terracotta
          [242, 204, 134], // sunlit cream-gold
        ],
        dustAlphaScale: 0.55,
        bokehAlphaScale: 0.085,
      },
      dark: {
        dust: [
          [244, 212, 154], // warm gold spark
          [228, 142, 86], // warm copper
          [255, 244, 224], // soft ivory spark
          [212, 118, 72], // deep ember copper
        ],
        bokeh: [
          [224, 136, 78], // warm copper glow
          [238, 192, 112], // soft gold glow
          [194, 96, 58], // ambient ember
        ],
        dustAlphaScale: 0.65,
        bokehAlphaScale: 0.075,
      },
    };

    let theme = getCurrentTheme();
    let palette = PALETTES[theme] || PALETTES.light;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const particles = [];
    const bokehs = [];

    const rand = (min, max) => min + Math.random() * (max - min);

    function buildScene() {
      particles.length = 0;
      bokehs.length = 0;

      const isCompact = width < 768;
      const dustCount = isCompact ? 36 : 48;
      const bokehCount = isCompact ? 6 : 8;

      for (let i = 0; i < dustCount; i++) {
        const depth = rand(0.28, 1.0);
        particles.push({
          x: rand(0, width),
          y: rand(0, height),
          r: rand(0.9, 2.5) * (0.65 + depth * 0.45),
          vx: rand(-7, 9) * depth,
          vy: rand(-14, -4) * depth,
          phase: rand(0, Math.PI * 2),
          freq: rand(0.35, 0.95),
          swayAmp: rand(4, 14) * depth,
          twinklePhase: rand(0, Math.PI * 2),
          twinkleSpeed: rand(0.8, 2.2),
          baseAlpha: rand(0.28, 0.85),
          depth,
          colorIdx: Math.floor(Math.random() * palette.dust.length),
        });
      }

      for (let i = 0; i < bokehCount; i++) {
        const depth = rand(0.18, 0.55);
        bokehs.push({
          x: rand(-60, width + 60),
          y: rand(-60, height + 60),
          r: rand(isCompact ? 55 : 75, isCompact ? 120 : 175),
          vx: rand(-5, 5),
          vy: rand(-6, -1.5),
          phase: rand(0, Math.PI * 2),
          freq: rand(0.14, 0.32),
          swayAmp: rand(8, 20),
          baseAlpha: rand(0.45, 1.0),
          depth,
          colorIdx: Math.floor(Math.random() * palette.bokeh.length),
        });
      }
    }

    function resize() {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (particles.length === 0) {
        buildScene();
      } else {
        // Keep existing particles gently within new viewport bounds
        particles.forEach((p) => {
          if (p.x > width + 20) p.x = rand(0, width);
          if (p.y > height + 20) p.y = rand(0, height);
        });
      }
    }

    // Subtle pointer & scroll reactivity
    let mouseTargetX = 0;
    let mouseTargetY = 0;
    let mouseSmoothX = 0;
    let mouseSmoothY = 0;

    if (isFinePointer) {
      window.addEventListener(
        "pointermove",
        (e) => {
          mouseTargetX = (e.clientX / Math.max(width, 1) - 0.5) * 2;
          mouseTargetY = (e.clientY / Math.max(height, 1) - 0.5) * 2;
        },
        { passive: true }
      );
    }

    let lastScrollY = window.scrollY;
    let scrollVelocity = 0;

    window.addEventListener(
      "scroll",
      () => {
        const currentY = window.scrollY;
        const delta = clamp(currentY - lastScrollY, -80, 80);
        scrollVelocity = clamp(scrollVelocity + delta * 0.35, -45, 45);
        lastScrollY = currentY;
      },
      { passive: true }
    );

    // Watch [data-theme] changes via MutationObserver
    const themeObserver = new MutationObserver(() => {
      const nextTheme = getCurrentTheme();
      if (nextTheme !== theme) {
        theme = nextTheme;
        palette = PALETTES[theme] || PALETTES.light;
      }
    });
    themeObserver.observe(root, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    let rafId = null;
    let lastTime = performance.now();
    let elapsed = 0;

    function render(now) {
      rafId = null;
      if (document.hidden) return;

      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      mouseSmoothX = lerp(mouseSmoothX, mouseTargetX, 0.045);
      mouseSmoothY = lerp(mouseSmoothY, mouseTargetY, 0.045);
      scrollVelocity *= Math.pow(0.08, dt);

      ctx.clearRect(0, 0, width, height);

      // 1. Soft atmospheric bokeh circles
      for (let i = 0; i < bokehs.length; i++) {
        const b = bokehs[i];
        const turbX = Math.sin(elapsed * b.freq + b.phase) * b.swayAmp;
        const turbY = Math.cos(elapsed * b.freq * 0.8 + b.phase) * b.swayAmp * 0.5;

        b.x += (b.vx + turbX * 0.15) * dt;
        b.y += (b.vy + turbY * 0.1 - scrollVelocity * b.depth * 1.4) * dt;

        const pad = b.r + 24;
        if (b.x < -pad) b.x = width + pad;
        else if (b.x > width + pad) b.x = -pad;
        if (b.y < -pad) b.y = height + pad;
        else if (b.y > height + pad) b.y = -pad;

        const drawX = b.x + mouseSmoothX * 26 * b.depth;
        const drawY = b.y + mouseSmoothY * 18 * b.depth;

        const rgb = palette.bokeh[b.colorIdx % palette.bokeh.length];
        const alpha = b.baseAlpha * palette.bokehAlphaScale;

        const grad = ctx.createRadialGradient(drawX, drawY, 0, drawX, drawY, b.r);
        grad.addColorStop(0, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha.toFixed(4)})`);
        grad.addColorStop(0.45, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${(alpha * 0.45).toFixed(4)})`);
        grad.addColorStop(1, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`);

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(drawX, drawY, b.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Floating light-dust motes
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const sway = Math.sin(elapsed * p.freq + p.phase) * p.swayAmp;

        p.x += (p.vx + sway * 0.45) * dt;
        p.y += (p.vy - scrollVelocity * p.depth * 2.2) * dt;

        const pad = 16;
        if (p.x < -pad) p.x = width + pad;
        else if (p.x > width + pad) p.x = -pad;
        if (p.y < -pad) p.y = height + pad;
        else if (p.y > height + pad) p.y = -pad;

        const drawX = p.x + mouseSmoothX * 22 * p.depth;
        const drawY = p.y + mouseSmoothY * 16 * p.depth;

        const twinkle =
          0.55 + 0.45 * Math.sin(elapsed * p.twinkleSpeed + p.twinklePhase);
        const alpha = p.baseAlpha * twinkle * palette.dustAlphaScale;
        const rgb = palette.dust[p.colorIdx % palette.dust.length];

        // Soft halo around larger motes
        if (p.r > 1.55) {
          ctx.fillStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${(alpha * 0.25).toFixed(4)})`;
          ctx.beginPath();
          ctx.arc(drawX, drawY, p.r * 2.4, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha.toFixed(4)})`;
        ctx.beginPath();
        ctx.arc(drawX, drawY, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = window.requestAnimationFrame(render);
    }

    function start() {
      if (rafId !== null || document.hidden) return;
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(render);
    }

    function stop() {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    let resizeTimer = null;
    window.addEventListener(
      "resize",
      () => {
        if (resizeTimer) window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(resize, 120);
      },
      { passive: true }
    );

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        stop();
      } else {
        start();
      }
    });

    resize();
    start();
  }

  /* =========================================================================
     5. 3D-Perspective-Tilt & Specular Spotlight (.fx-tilt-card)
     ========================================================================= */
  function initTiltCards() {
    if (prefersReducedMotion || !isFinePointer) return;
    const cards = Array.from(document.querySelectorAll(".fx-tilt-card"));
    if (cards.length === 0) return;

    cards.forEach((card) => {
      const isHero = card.classList.contains("hero-frame");
      const customMax = parseFloat(card.getAttribute("data-tilt-max"));
      const maxTilt = !Number.isNaN(customMax) ? customMax : isHero ? 3.5 : 6;

      let rafId = null;
      let pointerEvent = null;

      const applyTilt = () => {
        rafId = null;
        if (!pointerEvent) return;

        const rect = card.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;

        const px = clamp((pointerEvent.clientX - rect.left) / rect.width, 0, 1);
        const py = clamp((pointerEvent.clientY - rect.top) / rect.height, 0, 1);

        const rx = (0.5 - py) * 2 * maxTilt;
        const ry = (px - 0.5) * 2 * maxTilt;

        card.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
        card.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
        card.style.setProperty("--mx", `${(px * 100).toFixed(2)}%`);
        card.style.setProperty("--my", `${(py * 100).toFixed(2)}%`);
        card.style.setProperty("--glare-opacity", "1");
      };

      const onMove = (e) => {
        pointerEvent = e;
        if (rafId === null) {
          rafId = window.requestAnimationFrame(applyTilt);
        }
      };

      const onLeave = () => {
        pointerEvent = null;
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        card.style.setProperty("--rx", "0deg");
        card.style.setProperty("--ry", "0deg");
        card.style.setProperty("--glare-opacity", "0");
      };

      card.addEventListener("pointermove", onMove, { passive: true });
      card.addEventListener("pointerleave", onLeave, { passive: true });
      card.addEventListener("pointercancel", onLeave, { passive: true });
    });
  }

  /* =========================================================================
     6. Multi-Layer Scroll-Parallax ([data-parallax])
     ========================================================================= */
  function initParallax() {
    if (prefersReducedMotion) return;
    const nodes = Array.from(document.querySelectorAll("[data-parallax]"));
    if (nodes.length === 0) return;

    const items = nodes.map((el) => ({
      el,
      speed: parseFloat(el.getAttribute("data-parallax")) || 0.12,
      currentY: 0,
      visible: true,
    }));

    const visibleItems = new Set(items);

    if ("IntersectionObserver" in window) {
      visibleItems.clear();
      const map = new Map(items.map((item) => [item.el, item]));
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            const item = map.get(entry.target);
            if (!item) return;
            item.visible = entry.isIntersecting;
            if (entry.isIntersecting) {
              visibleItems.add(item);
              schedule();
            } else {
              visibleItems.delete(item);
            }
          });
        },
        { rootMargin: "120px 0px 120px 0px" }
      );
      items.forEach((item) => observer.observe(item.el));
    }

    let rafId = null;

    const update = () => {
      rafId = null;
      if (visibleItems.size === 0) return;

      const vh = window.innerHeight;
      const viewportCenter = vh * 0.5;

      visibleItems.forEach((item) => {
        const rect = item.el.getBoundingClientRect();
        // Subtract previously applied translateY to avoid transform feedback loop
        const baseTop = rect.top - item.currentY;
        const baseCenter = baseTop + rect.height * 0.5;
        const offset = clamp((viewportCenter - baseCenter) * item.speed, -110, 110);

        if (Math.abs(offset - item.currentY) > 0.05) {
          item.currentY = offset;
          item.el.style.transform = `translate3d(0, ${offset.toFixed(2)}px, 0)`;
        }
      });
    };

    function schedule() {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(update);
      }
    }

    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
  }

  /* =========================================================================
     7. Magnetic Buttons (.fx-magnetic) & Click-Ripple (.btn)
     ========================================================================= */
  function initMagneticButtons() {
    if (prefersReducedMotion || !isFinePointer) return;
    const buttons = Array.from(document.querySelectorAll(".fx-magnetic"));
    if (buttons.length === 0) return;

    const MAX_PULL = 7;

    buttons.forEach((btn) => {
      let rafId = null;
      let resetTimer = null;
      let latestEvent = null;

      const applyPull = () => {
        rafId = null;
        if (!latestEvent) return;

        const rect = btn.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;

        const relX =
          (latestEvent.clientX - (rect.left + rect.width * 0.5)) /
          (rect.width * 0.5);
        const relY =
          (latestEvent.clientY - (rect.top + rect.height * 0.5)) /
          (rect.height * 0.5);

        const tx = clamp(relX * MAX_PULL, -MAX_PULL, MAX_PULL);
        const ty = clamp(relY * MAX_PULL, -MAX_PULL, MAX_PULL);

        btn.style.transition = "transform 0.14s cubic-bezier(0.22, 1, 0.36, 1)";
        btn.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0)`;
      };

      const onEnter = () => {
        if (resetTimer) {
          window.clearTimeout(resetTimer);
          resetTimer = null;
        }
      };

      const onMove = (e) => {
        latestEvent = e;
        if (rafId === null) {
          rafId = window.requestAnimationFrame(applyPull);
        }
      };

      const onLeave = () => {
        latestEvent = null;
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        btn.style.transition = "transform 0.48s cubic-bezier(0.22, 1, 0.36, 1)";
        btn.style.transform = "translate3d(0, 0, 0)";
        resetTimer = window.setTimeout(() => {
          btn.style.transition = "";
          btn.style.transform = "";
          resetTimer = null;
        }, 500);
      };

      btn.addEventListener("pointerenter", onEnter, { passive: true });
      btn.addEventListener("pointermove", onMove, { passive: true });
      btn.addEventListener("pointerleave", onLeave, { passive: true });
      btn.addEventListener("pointercancel", onLeave, { passive: true });
    });
  }

  function initButtonRipple() {
    if (prefersReducedMotion) return;

    document.addEventListener("click", (e) => {
      const btn = e.target && e.target.closest ? e.target.closest(".btn") : null;
      if (!btn || btn.disabled) return;

      const rect = btn.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const size = Math.max(rect.width, rect.height) * 1.9;
      const isKeyboardClick = e.clientX === 0 && e.clientY === 0;
      const x = isKeyboardClick ? rect.width * 0.5 : e.clientX - rect.left;
      const y = isKeyboardClick ? rect.height * 0.5 : e.clientY - rect.top;

      const ripple = document.createElement("span");
      ripple.className = "fx-ripple";
      ripple.setAttribute("aria-hidden", "true");
      ripple.style.width = `${size}px`;
      ripple.style.height = `${size}px`;
      ripple.style.left = `${x - size * 0.5}px`;
      ripple.style.top = `${y - size * 0.5}px`;

      btn.appendChild(ripple);

      let removed = false;
      const cleanup = () => {
        if (removed) return;
        removed = true;
        ripple.remove();
      };

      ripple.addEventListener("animationend", cleanup, { once: true });
      window.setTimeout(cleanup, 750);
    });
  }

  /* =========================================================================
     8. Filter Re-Entrance Animation (.fx-card-enter)
     ========================================================================= */
  function initFilterReEntrance() {
    if (prefersReducedMotion) return;
    const filterButtons = Array.from(
      document.querySelectorAll("[data-filter], #reset-filters")
    );
    if (filterButtons.length === 0) return;

    const triggerEnter = () => {
      const visibleCards = Array.from(
        document.querySelectorAll("[data-project-card]:not(.is-hidden)")
      );
      if (visibleCards.length === 0) return;

      visibleCards.forEach((card) => {
        card.classList.remove("fx-card-enter");
        card.classList.add("is-visible");
      });

      // Next frame ensures animation restarts cleanly without forced sync layout jitter
      window.requestAnimationFrame(() => {
        visibleCards.forEach((card, index) => {
          const delay = Math.min(index * 45, 300);
          card.style.animationDelay = `${delay}ms`;
          card.classList.add("fx-card-enter");

          let cleaned = false;
          const cleanup = () => {
            if (cleaned) return;
            cleaned = true;
            card.classList.remove("fx-card-enter");
            card.style.animationDelay = "";
          };

          card.addEventListener("animationend", cleanup, { once: true });
          window.setTimeout(cleanup, 850 + delay);
        });
      });
    };

    filterButtons.forEach((btn) => {
      btn.addEventListener("click", triggerEnter);
    });
  }

  /* =========================================================================
     9. Ambient Desktop Pointer Glow (.fx-cursor-glow)
     ========================================================================= */
  function initCursorGlow() {
    if (prefersReducedMotion || !isFinePointer) return;
    const glow = document.querySelector(".fx-cursor-glow");
    if (!glow) return;

    const LERP_FACTOR = 0.12;
    let targetX = window.innerWidth * 0.5;
    let targetY = window.innerHeight * 0.5;
    let currentX = targetX;
    let currentY = targetY;
    let hasMoved = false;
    let rafId = null;

    const tick = () => {
      rafId = null;
      if (document.hidden) return;

      currentX = lerp(currentX, targetX, LERP_FACTOR);
      currentY = lerp(currentY, targetY, LERP_FACTOR);

      glow.style.setProperty("--cx", `${currentX.toFixed(1)}px`);
      glow.style.setProperty("--cy", `${currentY.toFixed(1)}px`);

      if (
        Math.abs(targetX - currentX) > 0.25 ||
        Math.abs(targetY - currentY) > 0.25
      ) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const wake = () => {
      if (rafId === null && !document.hidden) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    window.addEventListener(
      "pointermove",
      (e) => {
        targetX = e.clientX;
        targetY = e.clientY;
        if (!hasMoved) {
          hasMoved = true;
          currentX = targetX;
          currentY = targetY;
          glow.style.setProperty("--cx", `${currentX.toFixed(1)}px`);
          glow.style.setProperty("--cy", `${currentY.toFixed(1)}px`);
          glow.classList.add("is-active");
        }
        wake();
      },
      { passive: true }
    );

    root.addEventListener(
      "mouseleave",
      () => {
        glow.classList.remove("is-active");
      },
      { passive: true }
    );

    root.addEventListener(
      "mouseenter",
      () => {
        if (hasMoved) glow.classList.add("is-active");
      },
      { passive: true }
    );
  }

  /* =========================================================================
     Bootstrap
     ========================================================================= */
  function init() {
    initReveals();
    initScrollProgress();
    initStatCounters();
    initAmbientCanvas();
    initTiltCards();
    initParallax();
    initMagneticButtons();
    initButtonRipple();
    initFilterReEntrance();
    initCursorGlow();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
