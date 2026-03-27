/* ─────────────────────────────────────────────────────────────
   FURWAGEN — Scroll-Driven Animation Engine
   Lenis + GSAP + ScrollTrigger · Canvas Frame Renderer
───────────────────────────────────────────────────────────── */
'use strict';

gsap.registerPlugin(ScrollTrigger);

// ── CONSTANTS ───────────────────────────────────────────────
const FRAME_COUNT         = 180;   // updated after extract-frames.js
const FRAME_SPEED         = 1.5;   // video completes at 66.7% scroll
const IMAGE_SCALE         = 0.65;  // padded cover — smaller keeps car in view when canvas shifts
const HERO_FADE_END       = 0.15;  // hero fully invisible at this progress
const WINDOW_SIZE         = 0.08;  // section animation transition buffer

// ── FRAME ARRAY ─────────────────────────────────────────────
const frames = new Array(FRAME_COUNT).fill(null);

// ── STATE ───────────────────────────────────────────────────
let currentFrame    = 0;
let lenis           = null;
let sampledBgColor  = '#d2d2d2'; // matches video studio background
let sampleCounter   = 0;
let allFramesLoaded = false;

// ── DOM REFS ─────────────────────────────────────────────────
const loader        = document.getElementById('loader');
const loaderBar     = document.getElementById('loader-bar');
const loaderPct     = document.getElementById('loader-percent');
const canvas        = document.getElementById('canvas');
const ctx           = canvas.getContext('2d');
const scrollCont    = document.getElementById('scroll-container');
const heroOverlay   = document.getElementById('hero-overlay');
const flashEl       = document.getElementById('headlight-flash');
const floatLabels   = document.querySelectorAll('.float-label');
const header        = document.querySelector('.site-header');


// ════════════════════════════════════════════════════════════
// 1. CANVAS SETUP
// ════════════════════════════════════════════════════════════
function initCanvas() {
  resizeCanvas();
  window.addEventListener('resize', () => {
    resizeCanvas();
    if (frames[currentFrame]) drawFrame(currentFrame);
  });
}

function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width  = window.innerWidth  * dpr;
  canvas.height = window.innerHeight * dpr;
  canvas.style.width  = '100vw';
  canvas.style.height = '100vh';
  ctx.scale(dpr, dpr);
}

// Sample background color from frame corners (called every 20 frames)
function sampleBgColor(img) {
  const offCanvas = document.createElement('canvas');
  offCanvas.width  = 10;
  offCanvas.height = 10;
  const offCtx = offCanvas.getContext('2d');
  offCtx.drawImage(img, 0, 0, 10, 10);
  const data = offCtx.getImageData(0, 0, 1, 1).data;
  sampledBgColor = `rgb(${data[0]},${data[1]},${data[2]})`;
}

function drawFrame(index) {
  const img = frames[index];
  if (!img) return;

  const cw = canvas.width  / (window.devicePixelRatio || 1);
  const ch = canvas.height / (window.devicePixelRatio || 1);
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;

  const scale = Math.max(cw / iw, ch / ih) * IMAGE_SCALE;
  const dw = iw * scale;
  const dh = ih * scale;
  const dx = (cw - dw) / 2;
  const dy = (ch - dh) / 2;

  // Sample bg color every 20 frames
  sampleCounter++;
  if (sampleCounter % 20 === 0) sampleBgColor(img);

  ctx.fillStyle = sampledBgColor;
  ctx.fillRect(0, 0, cw, ch);
  ctx.drawImage(img, dx, dy, dw, dh);
}


// ════════════════════════════════════════════════════════════
// 2. FRAME PRELOADER
// ════════════════════════════════════════════════════════════
function initLoader() {
  let loadedCount = 0;

  function onFrameLoad(index) {
    loadedCount++;
    const pct = Math.round((loadedCount / FRAME_COUNT) * 100);
    loaderBar.style.width = pct + '%';
    loaderPct.textContent = pct + '%';

    // Draw first frame immediately when it loads
    if (index === 0 && frames[0]) drawFrame(0);

    if (loadedCount === FRAME_COUNT) {
      onAllFramesReady();
    }
  }

  // Phase 1: load first 10 frames immediately
  for (let i = 0; i < Math.min(10, FRAME_COUNT); i++) {
    loadSingleFrame(i, onFrameLoad);
  }

  // Phase 2: load remaining frames after small delay
  setTimeout(() => {
    for (let i = 10; i < FRAME_COUNT; i++) {
      loadSingleFrame(i, onFrameLoad);
    }
  }, 100);
}

function loadSingleFrame(index, callback) {
  const n = String(index + 1).padStart(4, '0');
  const img = new Image();
  img.onload  = () => { frames[index] = img; callback(index); };
  img.onerror = () => { frames[index] = null; callback(index); };
  img.src     = `frames/frame_${n}.jpg`;
}

function onAllFramesReady() {
  allFramesLoaded = true;

  // Hide loader
  gsap.to(loader, {
    opacity: 0,
    duration: 0.7,
    ease: 'power2.inOut',
    onComplete: () => {
      loader.style.display = 'none';
      // Start hero text animations
      heroOverlay.classList.add('is-visible');
      // Initialize everything now that we're ready
      setupScrollExperience();
    }
  });
}


// ════════════════════════════════════════════════════════════
// 3. LENIS SMOOTH SCROLL
// ════════════════════════════════════════════════════════════
function initLenis() {
  lenis = new Lenis({
    duration: 1.2,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
  });

  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}


// ════════════════════════════════════════════════════════════
// 4. FRAME → SCROLL BINDING
// ════════════════════════════════════════════════════════════
function initFrameScrollBinding() {
  ScrollTrigger.create({
    trigger: scrollCont,
    start:   'top top',
    end:     'bottom bottom',
    scrub:   true,
    onUpdate: (self) => {
      const p = self.progress;
      const accelerated = Math.min(p * FRAME_SPEED, 1);
      const index = Math.min(
        Math.floor(accelerated * FRAME_COUNT),
        FRAME_COUNT - 1
      );
      if (index !== currentFrame) {
        currentFrame = index;
        requestAnimationFrame(() => drawFrame(currentFrame));
      }
    },
  });
}


// ════════════════════════════════════════════════════════════
// 5. CAR POSITIONING — GSAP timeline scrub (zig-zag)
// ════════════════════════════════════════════════════════════
function initCarPositioning() {
  const canvasWrap = document.querySelector('.canvas-wrap');
  gsap.set(canvasWrap, { x: 0 });

  // Timeline label positions map directly to scroll progress fractions.
  // GSAP holds the last animated value between tweens automatically.
  const tl = gsap.timeline();
  tl
    .to(canvasWrap, { x: '25vw',  ease: 'power2.inOut', duration: 0.07 }, 0.18)  // → right (refacciones)
    .to(canvasWrap, { x: '-25vw', ease: 'power2.inOut', duration: 0.10 }, 0.40)  // → left (accesorios)
    .to(canvasWrap, { x: 0,       ease: 'power2.inOut', duration: 0.07 }, 0.65)  // → center (CTA)
    .set(canvasWrap, { x: 0 }, 1.00); // hold at center through end of scroll

  ScrollTrigger.create({
    trigger: scrollCont,
    start:   'top top',
    end:     'bottom bottom',
    scrub:   1.5,
    animation: tl,
  });
}


// ════════════════════════════════════════════════════════════
// 6. HERO FADE (scroll-driven fade OUT only)
// ════════════════════════════════════════════════════════════
function initHeroFade() {
  ScrollTrigger.create({
    trigger: scrollCont,
    start:   'top top',
    end:     'bottom bottom',
    scrub:   true,
    onUpdate: (self) => {
      const p = self.progress;
      const opacity = Math.max(0, 1 - p / HERO_FADE_END);
      heroOverlay.style.opacity = opacity;
      heroOverlay.style.pointerEvents = opacity > 0 ? 'auto' : 'none';
    },
  });
}


// ════════════════════════════════════════════════════════════
// 7. SECTION ANIMATION SYSTEM
// ════════════════════════════════════════════════════════════
function setupSectionAnimation(section) {
  const type    = section.dataset.animation || 'fade-up';
  const persist = section.dataset.persist === 'true';
  const enter   = parseFloat(section.dataset.enter) / 100;
  const leave   = parseFloat(section.dataset.leave) / 100;

  const children = section.querySelectorAll(
    '.section-label, .section-heading, .section-body, .section-note, ' +
    '.component-item, .cta-button, .stat-annotation, ' +
    '.cta-buttons, .form-label-text, .form-row, .form-submit, .footer-meta'
  );

  const tl = gsap.timeline({ paused: true });

  switch (type) {
    case 'fade-up':
      tl.from(children, {
        y: 50, opacity: 0,
        stagger: 0.12, duration: 0.9, ease: 'power3.out',
      });
      break;

    case 'stagger-up':
      tl.from(children, {
        y: 60, opacity: 0,
        stagger: 0.15, duration: 0.8, ease: 'power3.out',
      });
      break;

    case 'clip-reveal':
      tl.from(children, {
        clipPath: 'inset(100% 0 0 0)', opacity: 0,
        stagger: 0.15, duration: 1.2, ease: 'power4.inOut',
      });
      break;

    case 'blur-up':
      tl.from(children, {
        y: 50, opacity: 0, filter: 'blur(8px)',
        stagger: 0.12, duration: 1.0, ease: 'power3.out',
      });
      break;

    case 'scale-up':
      tl.from(children, {
        y: 40, scale: 0.88, opacity: 0,
        stagger: 0.12, duration: 1.0, ease: 'power2.out',
      });
      break;

    case 'rotate-in':
      tl.from(children, {
        y: 40, rotation: 3, opacity: 0,
        stagger: 0.10, duration: 0.9, ease: 'power3.out',
      });
      break;

    default:
      tl.from(children, {
        y: 40, opacity: 0,
        stagger: 0.1, duration: 0.8, ease: 'power3.out',
      });
  }

  let isIn = false;

  ScrollTrigger.create({
    trigger: scrollCont,
    start:   'top top',
    end:     'bottom bottom',
    scrub:   false,
    onUpdate: (self) => {
      const p = self.progress;
      const inZone = p >= enter - WINDOW_SIZE && p < leave;

      if (inZone && !isIn) {
        isIn = true;
        section.style.opacity = '1';
        section.classList.add('is-active');
        tl.play();
      } else if (!inZone && isIn && !persist) {
        isIn = false;
        section.classList.remove('is-active');
        // Quick fade out
        gsap.to(section, {
          opacity: 0, duration: 0.4, ease: 'power2.in',
          onComplete: () => { tl.pause(0); },
        });
      }
    },
  });
}

function initSectionAnimations() {
  document.querySelectorAll('.scroll-section').forEach(setupSectionAnimation);
}


// ════════════════════════════════════════════════════════════
// 8. COUNTER ANIMATIONS
// ════════════════════════════════════════════════════════════
function initCounters() {
  document.querySelectorAll('.stat-number').forEach((el) => {
    const target   = parseFloat(el.dataset.value);
    const decimals = parseInt(el.dataset.decimals || '0', 10);
    const displayAs = el.dataset.display || null;

    // Use proxy object to avoid gsap.from({textContent:0}) bug
    const proxy = { val: 0 };

    gsap.fromTo(
      proxy,
      { val: 0 },
      {
        val: target,
        duration: 2.2,
        ease: 'power2.out',
        onUpdate() {
          el.textContent = decimals > 0
            ? proxy.val.toFixed(decimals)
            : Math.round(proxy.val);
        },
        onComplete() {
          el.textContent = displayAs
            ? displayAs
            : (decimals > 0 ? target.toFixed(decimals) : target);
        },
        scrollTrigger: {
          trigger: el.closest('.scroll-section'),
          start:   'top 80%',
          toggleActions: 'play none none reset',
        },
      }
    );
  });
}


// ════════════════════════════════════════════════════════════
// 9. FLOATING LABELS (Fase 2: 22-42%)
// ════════════════════════════════════════════════════════════
function initFloatingLabels() {
  const LABELS_ENTER = 0.27;
  const LABELS_LEAVE = 0.42;
  let labelsIn = false;

  ScrollTrigger.create({
    trigger: scrollCont,
    start:   'top top',
    end:     'bottom bottom',
    scrub:   false,
    onUpdate: (self) => {
      const p = self.progress;

      if (p >= LABELS_ENTER && p < LABELS_LEAVE && !labelsIn) {
        labelsIn = true;
        gsap.to(floatLabels, {
          opacity: 1,
          x: 0,
          stagger: 0.18,
          duration: 0.6,
          ease: 'power3.out',
        });
      } else if ((p < LABELS_ENTER || p >= LABELS_LEAVE) && labelsIn) {
        labelsIn = false;
        gsap.to(floatLabels, {
          opacity: 0,
          x: -20,
          stagger: 0.08,
          duration: 0.35,
          ease: 'power2.in',
        });
      }
    },
  });
}


// ════════════════════════════════════════════════════════════
// 10. HEADLIGHT FLASH (fires once at Phase 4 entry ~72%)
// ════════════════════════════════════════════════════════════
function initHeadlightFlash() {
  let hasFlashed = false;
  const FLASH_AT = 0.72;

  ScrollTrigger.create({
    trigger: scrollCont,
    start:   'top top',
    end:     'bottom bottom',
    scrub:   false,
    onUpdate: (self) => {
      if (!hasFlashed && self.progress >= FLASH_AT) {
        hasFlashed = true;
        const tl = gsap.timeline();
        tl.to(flashEl, { opacity: 1, duration: 0.25, ease: 'power2.in' });
        tl.to(flashEl, { opacity: 0.6, duration: 0.15 });
        tl.to(flashEl, { opacity: 0.95, duration: 0.1 });
        tl.to(flashEl, { opacity: 0, duration: 0.5, ease: 'power2.out' });
      }
    },
  });
}


// ════════════════════════════════════════════════════════════
// 11. NAV BEHAVIOR
// ════════════════════════════════════════════════════════════
function initNavBehavior() {
  ScrollTrigger.create({
    trigger: scrollCont,
    start:   'top+=50 top',
    end:     'bottom bottom',
    scrub:   false,
    onEnter:      () => header.classList.add('scrolled'),
    onLeaveBack:  () => header.classList.remove('scrolled'),
  });
}


// ════════════════════════════════════════════════════════════
// 12. CTA FORM
// ════════════════════════════════════════════════════════════
function initNewsletterForm() {
  const form       = document.getElementById('cta-form');
  const emailInput = document.getElementById('cta-email');
  const successEl  = document.getElementById('form-success');
  const formRow    = document.querySelector('.form-row');

  if (!form) return;

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = emailInput.value.trim();

    if (!emailRegex.test(email)) {
      emailInput.classList.add('error');
      gsap.fromTo(
        emailInput,
        { x: 0 },
        {
          keyframes: { x: [-6, 6, -5, 5, -3, 3, 0] },
          duration: 0.45,
          ease: 'power1.inOut',
          onComplete: () => emailInput.classList.remove('error'),
        }
      );
      return;
    }

    // Success path — fade form row out, show confirmation
    gsap.to(formRow, {
      opacity: 0, y: -12, duration: 0.35, ease: 'power2.in',
      onComplete: () => {
        formRow.style.display = 'none';
        successEl.classList.add('is-visible');
        gsap.fromTo(
          successEl,
          { opacity: 0, y: 10 },
          { opacity: 1, y: 0, duration: 0.45, ease: 'power3.out' }
        );
      },
    });
  });
}


// ════════════════════════════════════════════════════════════
// 13. CTA BUTTON MICRO-INTERACTIONS
// ════════════════════════════════════════════════════════════
function initCTAButtons() {
  document.querySelectorAll('.cta-button').forEach((btn) => {
    btn.addEventListener('mouseenter', () => {
      gsap.to(btn, { scale: 1.03, duration: 0.25, ease: 'power2.out' });
    });
    btn.addEventListener('mouseleave', () => {
      gsap.to(btn, { scale: 1.0,  duration: 0.25, ease: 'power2.out' });
    });
  });
}


// ════════════════════════════════════════════════════════════
// MAIN SETUP — called after all frames loaded
// ════════════════════════════════════════════════════════════
function setupScrollExperience() {
  initLenis();
  initFrameScrollBinding();
  initCarPositioning();
  initHeroFade();
  initSectionAnimations();
  initCounters();
  initFloatingLabels();
  initHeadlightFlash();
  initNavBehavior();
  initNewsletterForm();
  initCTAButtons();

  // Refresh ScrollTrigger after layout is settled
  setTimeout(() => ScrollTrigger.refresh(), 100);
}


// ════════════════════════════════════════════════════════════
// INIT
// ════════════════════════════════════════════════════════════
(function init() {
  initCanvas();
  initLoader();
})();
