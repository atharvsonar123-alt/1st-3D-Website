(() => {
  const FRAME_COUNT = 80;
  const MAX_ORBIT_DEG = 90;

  const track = document.getElementById("orbit-track");
  const canvas = document.getElementById("orbit-canvas");
  const ctx = canvas.getContext("2d", { alpha: false });

  const preloader = document.getElementById("preloader");
  const preloaderBar = document.getElementById("preloader-bar");
  const preloaderPercent = document.getElementById("preloader-percent");

  const orbitHud = document.getElementById("orbit-hud");
  const hudFrame = document.getElementById("hud-frame");
  const hudAngle = document.getElementById("hud-angle");
  const hudProgress = document.getElementById("hud-progress");
  const hudDots = Array.from(document.querySelectorAll(".hud__dot"));
  const beats = Array.from(document.querySelectorAll(".beat"));
  const scrollProgressBar = document.getElementById("scroll-progress");

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const frames = new Array(FRAME_COUNT);
  let loadedCount = 0;
  let targetProgress = 0;
  let smoothProgress = 0;
  let lastRenderedIndex = -1;
  let rafId = null;

  function frameUrl(index) {
    const padded = String(index + 1).padStart(3, "0");
    return `frames/ezgif-frame-${padded}.jpg`;
  }

  function clamp01(value) {
    return Math.min(1, Math.max(0, value));
  }

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    lastRenderedIndex = -1;
    renderFrame(Math.round(smoothProgress * (FRAME_COUNT - 1)));
  }

  /**
   * Draw an image covering the viewport while keeping top-center head framing intact.
   */
  function drawImageCover(img) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const iw = img.naturalWidth || 1920;
    const ih = img.naturalHeight || 1080;

    const scale = Math.max(vw / iw, vh / ih);
    const drawW = iw * scale;
    const drawH = ih * scale;

    const offsetX = (vw - drawW) * 0.5;
    const offsetY = (vh - drawH) * 0.1;

    ctx.fillStyle = "#08080a";
    ctx.fillRect(0, 0, vw, vh);
    ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
  }

  function findNearestLoadedFrame(index) {
    if (frames[index] && frames[index].complete && frames[index].naturalWidth > 0) {
      return frames[index];
    }
    for (let offset = 1; offset < FRAME_COUNT; offset++) {
      const before = index - offset;
      if (before >= 0 && frames[before]?.complete && frames[before].naturalWidth > 0) {
        return frames[before];
      }
      const after = index + offset;
      if (after < FRAME_COUNT && frames[after]?.complete && frames[after].naturalWidth > 0) {
        return frames[after];
      }
    }
    return null;
  }

  function renderFrame(index) {
    const clampedIndex = Math.max(0, Math.min(FRAME_COUNT - 1, index));
    if (clampedIndex === lastRenderedIndex) return;

    const img = findNearestLoadedFrame(clampedIndex);
    if (!img) return;

    drawImageCover(img);
    lastRenderedIndex = clampedIndex;
  }

  function updateBeats(progress) {
    for (const beat of beats) {
      const start = parseFloat(beat.dataset.start);
      const end = parseFloat(beat.dataset.end);
      const fadeSpan = 0.065;

      let opacity = 0;
      if (progress >= start && progress <= end) {
        const fadeIn = start === 0 ? 1 : clamp01((progress - start) / fadeSpan);
        const fadeOut = end === 1 ? 1 : clamp01((end - progress) / fadeSpan);
        opacity = Math.min(fadeIn, fadeOut);
      }

      beat.style.opacity = opacity.toFixed(3);

      const isCentered = beat.classList.contains("beat--center-bottom");
      const translateY = (1 - opacity) * 18;
      beat.style.transform = isCentered
        ? `translate(-50%, ${translateY.toFixed(1)}px)`
        : `translateY(${translateY.toFixed(1)}px)`;
    }
  }

  function updateHud(progress, frameIndex) {
    const frameLabel = String(frameIndex + 1).padStart(2, "0");
    const angle = Math.round(progress * MAX_ORBIT_DEG);

    hudFrame.textContent = `FRAME ${frameLabel} / ${FRAME_COUNT}`;
    hudAngle.textContent = `${String(angle).padStart(2, "0")}°`;
    hudProgress.style.height = `${(progress * 100).toFixed(2)}%`;

    let activeDotIndex = 0;
    let minDistance = Infinity;
    hudDots.forEach((dot, idx) => {
      const target = parseFloat(dot.dataset.scrollProgress);
      const dist = Math.abs(progress - target);
      if (dist < minDistance) {
        minDistance = dist;
        activeDotIndex = idx;
      }
    });

    hudDots.forEach((dot, idx) => {
      dot.classList.toggle("is-active", idx === activeDotIndex);
    });
  }

  function updateHudVisibility() {
    if (!orbitHud) return;
    const rect = track.getBoundingClientRect();
    // Hide the orbit HUD once the user scrolls past the sticky orbit track into the portfolio sections.
    const pastOrbit = rect.bottom <= window.innerHeight * 0.65;
    orbitHud.classList.toggle("is-hidden-hud", pastOrbit);
  }

  function updateGlobalScrollProgress() {
    if (!scrollProgressBar) return;
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = docHeight > 0 ? Math.min(1, Math.max(0.04, scrollTop / docHeight)) : 0.04;
    scrollProgressBar.style.transform = `scaleX(${ratio.toFixed(3)})`;
  }

  function computeScrollProgress() {
    const rect = track.getBoundingClientRect();
    const scrollable = track.offsetHeight - window.innerHeight;
    if (scrollable <= 0) return 0;
    return clamp01(-rect.top / scrollable);
  }

  function tick() {
    const damping = prefersReducedMotion ? 1 : 0.16;
    const delta = targetProgress - smoothProgress;

    if (Math.abs(delta) < 0.0004) {
      smoothProgress = targetProgress;
    } else {
      smoothProgress += delta * damping;
    }

    const frameIndex = Math.round(smoothProgress * (FRAME_COUNT - 1));
    renderFrame(frameIndex);
    updateBeats(smoothProgress);
    updateHud(smoothProgress, frameIndex);

    if (Math.abs(targetProgress - smoothProgress) >= 0.0004) {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = null;
    }
  }

  function scheduleTick() {
    targetProgress = computeScrollProgress();
    updateHudVisibility();
    updateGlobalScrollProgress();
    if (rafId === null) {
      rafId = requestAnimationFrame(tick);
    }
  }

  function scrollToOrbitProgress(progress) {
    const scrollable = track.offsetHeight - window.innerHeight;
    const targetY = track.offsetTop + scrollable * clamp01(progress);
    window.scrollTo({
      top: targetY,
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  }

  function buildLoadOrder() {
    const order = [0];
    const seen = new Set(order);

    for (let i = 8; i < FRAME_COUNT; i += 8) {
      order.push(i);
      seen.add(i);
    }
    for (let i = 0; i < FRAME_COUNT; i++) {
      if (!seen.has(i)) order.push(i);
    }
    return order;
  }

  function preloadFrames() {
    const order = buildLoadOrder();
    let hidden = false;

    const finishPreloader = () => {
      if (hidden) return;
      hidden = true;
      preloader.classList.add("is-hidden");
      lastRenderedIndex = -1;
      scheduleTick();
    };

    order.forEach((index) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        loadedCount += 1;
        const pct = Math.round((loadedCount / FRAME_COUNT) * 100);
        preloaderBar.style.width = `${pct}%`;
        preloaderPercent.textContent = `${pct}%`;

        if (index === 0) {
          renderFrame(0);
        }
        if (loadedCount === FRAME_COUNT) {
          finishPreloader();
        }
      };
      img.onerror = () => {
        loadedCount += 1;
        if (loadedCount === FRAME_COUNT) {
          finishPreloader();
        }
      };
      img.src = frameUrl(index);
      frames[index] = img;
    });

    window.setTimeout(finishPreloader, 3500);
  }

  // Portfolio Interactive Controls
  function initPortfolioInteractions() {
    // Active Left Nav Section Tracking
    const navLinks = Array.from(document.querySelectorAll(".left-nav-link[data-nav-section]"));
    const trackedSections = navLinks
      .map((link) => document.getElementById(link.getAttribute("data-nav-section")))
      .filter(Boolean);

    const updateActiveNav = () => {
      if (!trackedSections.length) return;
      const anchorY = window.scrollY + window.innerHeight * 0.35;
      let activeId = trackedSections[0].id;

      for (const sec of trackedSections) {
        if (sec.offsetTop <= anchorY) {
          activeId = sec.id;
        }
      }

      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 24) {
        activeId = trackedSections[trackedSections.length - 1].id;
      }

      navLinks.forEach((link) => {
        link.classList.toggle("is-active", link.getAttribute("data-nav-section") === activeId);
      });
    };

    window.addEventListener("scroll", updateActiveNav, { passive: true });
    updateActiveNav();

    // Mobile menu toggle
    const menuBtn = document.getElementById("mobile-menu-btn");
    const mobileMenu = document.getElementById("mobile-menu");
    if (menuBtn && mobileMenu) {
      menuBtn.addEventListener("click", () => {
        const isHidden = mobileMenu.hasAttribute("hidden");
        if (isHidden) {
          mobileMenu.removeAttribute("hidden");
          menuBtn.setAttribute("aria-expanded", "true");
        } else {
          mobileMenu.setAttribute("hidden", "");
          menuBtn.setAttribute("aria-expanded", "false");
        }
      });
      document.querySelectorAll(".mobile-nav-link").forEach((link) => {
        link.addEventListener("click", () => {
          mobileMenu.setAttribute("hidden", "");
          menuBtn.setAttribute("aria-expanded", "false");
        });
      });
    }

    // Interactive Skill Journey Filter
    const filterBtns = document.querySelectorAll(".skill-filter-btn");
    const skillCards = document.querySelectorAll(".skill-group-card");
    const activeClasses =
      "skill-filter-btn px-gutter-md py-gutter-xs rounded-full bg-primary text-on-primary font-mono text-label-sm transition-colors duration-state-change";
    const inactiveClasses =
      "skill-filter-btn px-gutter-md py-gutter-xs rounded-full bg-surface-container-low text-on-surface-variant border border-outline-variant font-mono text-label-sm transition-colors duration-state-change hover:text-on-surface";

    filterBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.getAttribute("data-skill-filter");
        filterBtns.forEach((b) => {
          const active = b === btn;
          b.setAttribute("aria-selected", active ? "true" : "false");
          b.className = active ? activeClasses : inactiveClasses;
        });
        skillCards.forEach((card) => {
          if (target === "all" || card.getAttribute("data-skill-group") === target) {
            card.removeAttribute("hidden");
          } else {
            card.setAttribute("hidden", "");
          }
        });
      });
    });

    // Project Detail Modal
    const projects = {
      inspector: {
        eyebrow: "PROJECT 01 // COMPUTER VISION CONCEPT",
        title: "AI Visual Quality Inspector",
        desc: "An AI-powered computer vision concept designed to identify manufacturing defects and automate product quality inspection.",
        note: "Status: Concept architecture & computer vision exploration. External repository link will be added once published.",
      },
      beyond: {
        eyebrow: "PROJECT 02 // CREATIVE VENTURE",
        title: "Beyond Us",
        desc: "A creative faceless content venture exploring science, mysteries, psychology and fascinating questions through engaging visual storytelling.",
        note: "Status: Active creative exploration combining research, narrative scripting, and AI-assisted visual production.",
      },
      portfolio: {
        eyebrow: "PROJECT 03 // INTERACTIVE WEB",
        title: "Personal 3D Portfolio",
        desc: "An interactive personal website exploring 3D environments, cinematic transitions and modern web experiences.",
        note: "Architecture target: React, Three.js / React Three Fiber, GSAP, Tailwind CSS, and Framer Motion.",
      },
    };

    const modal = document.getElementById("project-modal");
    const modalEyebrow = document.getElementById("modal-eyebrow");
    const modalTitle = document.getElementById("modal-title");
    const modalDesc = document.getElementById("modal-desc");
    const modalNote = document.getElementById("modal-note");
    const closeBtn = document.getElementById("modal-close-btn");

    const closeModal = () => {
      if (modal) modal.setAttribute("hidden", "");
    };

    document.querySelectorAll(".view-project-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const data = projects[btn.getAttribute("data-project-id")];
        if (!data || !modal) return;
        modalEyebrow.textContent = data.eyebrow;
        modalTitle.textContent = data.title;
        modalDesc.textContent = data.desc;
        modalNote.textContent = data.note;
        modal.removeAttribute("hidden");
      });
    });

    if (closeBtn && modal) {
      closeBtn.addEventListener("click", closeModal);
      modal.addEventListener("click", (e) => {
        if (e.target === modal) closeModal();
      });
      window.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && !modal.hasAttribute("hidden")) closeModal();
      });
    }

    // Placeholder contact link toast
    const toast = document.getElementById("contact-toast");
    const toastText = document.getElementById("contact-toast-text");
    let toastTimer;

    document.querySelectorAll(".contact-action-link").forEach((link) => {
      link.addEventListener("click", (e) => {
        if (link.getAttribute("href") === "#contact") {
          e.preventDefault();
          const label = link.getAttribute("data-contact-label");
          if (toast && toastText) {
            toastText.textContent = `${label} profile link is a placeholder — ready for your URL.`;
            toast.removeAttribute("hidden");
            clearTimeout(toastTimer);
            toastTimer = setTimeout(() => {
              toast.setAttribute("hidden", "");
            }, 3000);
          }
        }
      });
    });
  }

  // Event bindings
  window.addEventListener("scroll", scheduleTick, { passive: true });
  window.addEventListener("resize", resizeCanvas);

  hudDots.forEach((dot) => {
    dot.addEventListener("click", () => {
      const p = parseFloat(dot.dataset.scrollProgress);
      if (!Number.isNaN(p)) scrollToOrbitProgress(p);
    });
  });

  // Init
  resizeCanvas();
  preloadFrames();
  initPortfolioInteractions();
  scheduleTick();
})();
