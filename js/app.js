/**
 * ALAI HUB — app.js  (v6)
 * ─────────────────────────────────────────────────────
 * Changes in v6:
 *   • Per-card scroll IMPULSE: each card reacts to scrolling
 *     in a DIFFERENT direction (ix/iy influence vectors)
 *   • True simultaneous multi-axis scrolling (X+Y always together)
 *   • Uniform card size 540×360 → hw=270 hh=180 for all
 *   • Cluster + disperse animation ~45% faster
 */

'use strict';

/* ═══════════════════════════════════════════════════
   CONFIG
═══════════════════════════════════════════════════ */
const LOADER_MIN_MS   = 1000;
const INERTIA_DECAY   = 0.88;
const INERTIA_STOP    = 0.25;
const DRAG_DEADZONE   = 5;
const IMPULSE_FACTOR  = 0.80;  // stronger — cards scatter visibly on scroll
const IMPULSE_DECAY   = 0.91;  // slightly slower decay — motion lingers nicely
const MAX_IMPULSE     = 320;   // higher cap for dramatic scatter
const EXISTING_PAGES  = ['events.html', 'menu.html', 'contact.html'];

/* Tile repeat dimensions */
const TILE_W = 3900;
const TILE_H = 2300;

/* ═══════════════════════════════════════════════════
   CARD POSITIONS
   All cards uniform 540×360 → hw=270, hh=180
   Center tile (shifted by +TILE_W, +TILE_H for positive coords).
═══════════════════════════════════════════════════ */
const CARD_POSITIONS = [
  { id:'card-events',     x:4100, y:2480, rot: 1.2,  hw:270, hh:180 },
  { id:'card-ateliere',   x:4780, y:3060, rot:-2.1,  hw:270, hh:180 },
  { id:'card-galerie',    x:5420, y:2380, rot: 0.8,  hw:270, hh:180 },
  { id:'card-comunitate', x:5860, y:3000, rot:-1.5,  hw:270, hh:180 },
  { id:'card-bar',        x:4360, y:3720, rot: 2.3,  hw:270, hh:180 },
  { id:'card-muzica',     x:6400, y:2500, rot:-0.9,  hw:270, hh:180 },
  { id:'card-rezidenta',  x:6820, y:3080, rot: 1.7,  hw:270, hh:180 },
  { id:'card-spatiu',     x:5040, y:3920, rot:-1.8,  hw:270, hh:180 },
  { id:'card-contact',    x:6500, y:3800, rot: 0.5,  hw:270, hh:180 },
  { id:'card-instagram',  x:7040, y:2640, rot:-2.4,  hw:270, hh:180 },
  { id:'card-sculpture',  x:7570, y:3960, rot: 1.5,  hw:270, hh:180 },
  { id:'card-face',       x:3700, y:4350, rot:-1.2,  hw:270, hh:180 },
  { id:'card-abstract',   x:3700, y:3090, rot: 0.9,  hw:270, hh:180 },
  { id:'card-sun-collection', x:7210, y:2070, rot:-2.3, hw:270, hh:180 },
  { id:'card-matisse',    x:5830, y:4350, rot: 1.8,  hw:270, hh:180 },
  { id:'card-clay-cup',   x:7570, y:3180, rot:-1.6,  hw:270, hh:180 },
  { id:'card-noguchi',    x:6580, y:4350, rot: 2.1,  hw:270, hh:180 },
];

/* Cluster spawn point = geometric center of card layout */
const SPAWN = { x: 5650, y: 3220 };

/* Spacing Factor for Cards (1.0 = original, smaller = closer) */
const CARD_SPACING_FACTOR = 0.82;

/* Scale coordinates relative to SPAWN */
CARD_POSITIONS.forEach(pos => {
  const dx = (pos.x + pos.hw) - SPAWN.x;
  const dy = (pos.y + pos.hh) - SPAWN.y;
  pos.x = Math.round(SPAWN.x + dx * CARD_SPACING_FACTOR - pos.hw);
  pos.y = Math.round(SPAWN.y + dy * CARD_SPACING_FACTOR - pos.hh);
});


/* 8 surrounding tile offsets */
const TILE_CLONE_OFFSETS = [
  [-1,-1],[0,-1],[1,-1],
  [-1, 0],      [1, 0],
  [-1, 1],[0, 1],[1, 1],
].map(([i,j]) => [i * TILE_W, j * TILE_H]);

/* ═══════════════════════════════════════════════════
   DRIFT PARAMS + SCROLL INFLUENCE
   ax/ay: drift amplitude (px)
   fx/fy: drift frequency (rad/ms)
   px/py: drift phase offset (rad)
   ix/iy: scroll influence:
           > 1  = moves MORE than canvas pan
           0–1  = moves LESS (parallax depth)
           < 0  = moves OPPOSITE direction!
═══════════════════════════════════════════════════ */
/*
  ix/iy = how each card reacts to a canvas pan of (dx,dy):
    ix= 2.0 → flies right (double speed)
    ix=-2.0 → flies LEFT (opposite direction!)
    iy=-2.0 → flies UP when you scroll down
  The wide variety here creates the simultaneous multi-direction scatter.
*/
const DRIFT_PARAMS = [
  { id:'card-events',         ax:95,  ay:65,  fx:0.000380, fy:0.000290, px:0.00, py:1.20, ix: 2.2,  iy:-1.8  },
  { id:'card-ateliere',       ax:65,  ay:85,  fx:0.000440, fy:0.000350, px:2.10, py:0.55, ix:-2.0,  iy: 2.4  },
  { id:'card-galerie',        ax:75,  ay:55,  fx:0.000295, fy:0.000415, px:1.55, py:3.05, ix: 1.6,  iy:-2.2  },
  { id:'card-comunitate',     ax:85,  ay:70,  fx:0.000510, fy:0.000275, px:0.82, py:2.40, ix:-1.8,  iy:-1.6  },
  { id:'card-bar',            ax:60,  ay:80,  fx:0.000330, fy:0.000475, px:3.20, py:1.00, ix: 2.4,  iy: 2.0  },
  { id:'card-muzica',         ax:80,  ay:60,  fx:0.000465, fy:0.000348, px:1.80, py:0.30, ix:-2.2,  iy:-2.0  },
  { id:'card-rezidenta',      ax:70,  ay:90,  fx:0.000400, fy:0.000290, px:2.72, py:1.62, ix: 0.8,  iy: 2.6  },
  { id:'card-spatiu',         ax:90,  ay:50,  fx:0.000262, fy:0.000528, px:0.44, py:2.82, ix: 2.6,  iy: 0.6  },
  { id:'card-contact',        ax:55,  ay:75,  fx:0.000548, fy:0.000382, px:1.10, py:0.90, ix:-2.4,  iy: 1.8  },
  { id:'card-instagram',      ax:75,  ay:65,  fx:0.000318, fy:0.000432, px:2.50, py:3.52, ix: 1.8,  iy:-2.4  },
  { id:'card-sculpture',      ax:80,  ay:60,  fx:0.000350, fy:0.000420, px:1.10, py:2.30, ix:-1.6,  iy: 2.2  },
  { id:'card-face',           ax:70,  ay:85,  fx:0.000450, fy:0.000320, px:2.50, py:0.80, ix:-2.6,  iy:-1.4  },
  { id:'card-abstract',       ax:90,  ay:55,  fx:0.000280, fy:0.000490, px:0.50, py:1.70, ix: 2.0,  iy:-2.6  },
  { id:'card-sun-collection', ax:65,  ay:75,  fx:0.000520, fy:0.000380, px:3.10, py:1.20, ix:-1.4,  iy:-2.0  },
  { id:'card-matisse',        ax:75,  ay:70,  fx:0.000410, fy:0.000450, px:1.80, py:2.90, ix: 2.8,  iy: 1.2  },
  { id:'card-clay-cup',       ax:85,  ay:80,  fx:0.000330, fy:0.000360, px:0.90, py:0.40, ix: 1.0,  iy:-2.8  },
  { id:'card-noguchi',        ax:60,  ay:90,  fx:0.000480, fy:0.000280, px:2.20, py:3.10, ix:-2.8,  iy: 2.8  },
];

/* ═══════════════════════════════════════════════════
   CARD CONTENT
═══════════════════════════════════════════════════ */
const CARD_CONTENT = {
  'card-events': {
    label: 'Alai Hub / Evenimente', title: 'Evenimente',
    desc:  'Descoperă evenimentele culturale, concertele și sesiunile speciale care se desfășoară la Alai Hub — un spațiu viu, în continuă schimbare.',
    img: 'assets/cards/events.png', ctaUrl: 'events.html',
  },
  'card-ateliere': {
    label: 'Alai Hub / Ateliere', title: 'Ateliere Creative',
    desc:  'Workshop-uri de artă, fotografie, ceramică și design conduse de artiști locali. Încearcă ceva nou, înveți prin practică.',
    img: 'assets/cards/ateliere.png', ctaUrl: '#',
  },
  'card-galerie': {
    label: 'Alai Hub / Galerie', title: 'Galerie',
    desc:  'Expoziții temporare și permanente ale artiștilor emergenti și consacrați din Cluj-Napoca și România.',
    img: 'assets/cards/galerie.png', ctaUrl: '#',
  },
  'card-comunitate': {
    label: 'Alai Hub / Comunitate', title: 'Comunitate',
    desc:  'O comunitate vie de creatori, gânditori și exploratori. Alai Hub este locul unde conexiunile reale se întâmplă.',
    img: 'assets/cards/comunitate.png', ctaUrl: '#',
  },
  'card-bar': {
    label: 'Alai Hub / Bar', title: 'Bar & Lounge',
    desc:  'Un spațiu relaxat pentru discuții, conexiuni și momente de inspirație. Vinuri naturale, cafea bună, conversații autentice.',
    img: 'assets/cards/bar.png', ctaUrl: 'menu.html',
  },
  'card-muzica': {
    label: 'Alai Hub / Muzică', title: 'Muzică',
    desc:  'Concerte intime, DJ sets și sesiuni de ascultare vinil cu artiști locali și internaționali în spațiul nostru acustic.',
    img: 'assets/cards/muzica.png', ctaUrl: '#',
  },
  'card-rezidenta': {
    label: 'Alai Hub / Rezidențe', title: 'Rezidențe Artistice',
    desc:  'Program de rezidență pentru artiști vizuali, muzicieni și scriitori. Spațiu, timp și o comunitate care susține creația.',
    img: 'assets/cards/rezidenta.png', ctaUrl: '#',
  },
  'card-spatiu': {
    label: 'Alai Hub / Spațiu', title: 'Spațiu de Închiriat',
    desc:  'Închiriază spațiul nostru versatil pentru lansări, prezentări, shootinguri fotografice sau petreceri private.',
    img: 'assets/cards/spatiu.png', ctaUrl: '#',
  },
  'card-contact': {
    label: 'Alai Hub / Contact', title: 'Contactează-ne',
    desc:  'Scrie-ne pentru colaborări, parteneriate, rezervări sau orice întrebare. Echipa Alai Hub este aici pentru tine.',
    img: 'assets/cards/contact.png', ctaUrl: 'mailto:hello@alaihub.ro',
  },
  'card-sculpture': {
    label: 'Alai Hub / Sculptură', title: 'Atelierul de Sculptură',
    desc:  'Descoperă arta modelajului în lut și a sculpturii în cadrul atelierelor noastre practice organizate în colaborare cu sculptori locali.',
    img: 'assets/cards/sculpture.jpg', ctaUrl: '#',
  },
  'card-face': {
    label: 'Alai Hub / Ilustrație', title: 'Expoziții de Ilustrație',
    desc:  'O incursiune în universul vizual al ilustratorilor contemporani. Vernisaje, expoziții și discuții despre arta grafică digitală și analogică.',
    img: 'assets/cards/face.jpg', ctaUrl: '#',
  },
  'card-abstract': {
    label: 'Alai Hub / Design Vizual', title: 'Design & Compoziție',
    desc:  'Explorări tematice inspirate de formele abstracte și culorile vii ale curentelor artistice moderne din secolul XX.',
    img: 'assets/cards/abstract.jpg', ctaUrl: '#',
  },
  'card-sun-collection': {
    label: 'Alai Hub / Print & Poster', title: 'Grafică Tipărită',
    desc:  'Expoziții și colecții speciale de afișe, printuri artistice și lucrări serigrafiate realizate în ediții limitate la Alai Hub.',
    img: 'assets/cards/sun-collection.jpg', ctaUrl: '#',
  },
  'card-matisse': {
    label: 'Alai Hub / Colaj & Culoare', title: 'Ateliere de Colaj',
    desc:  'Exprimă-te prin formă și culoare în stilul marilor maeștri moderni, experimentând cu decupaje, texturi și compoziții libere.',
    img: 'assets/cards/matisse.jpg', ctaUrl: '#',
  },
  'card-clay-cup': {
    label: 'Alai Hub / Ceramică', title: 'Ceramică & Modelaj',
    desc:  'Modelaj manual și ceramică utilitară sau decorativă. Cursuri destinate atât începătorilor, cât și celor care doresc să își perfecționeze tehnica.',
    img: 'assets/cards/clay-cup.jpg', ctaUrl: '#',
  },
  'card-noguchi': {
    label: 'Alai Hub / Design de Obiect', title: 'Design Interior',
    desc:  'Prezentări, discuții și workshop-uri despre designul de obiect și iluminatul sculptural care definesc spațiile moderne și armonia lor.',
    img: 'assets/cards/noguchi.jpg', ctaUrl: '#',
  },
};

/* ═══════════════════════════════════════════════════
   SHARED STATE
═══════════════════════════════════════════════════ */
const DragState = { didDrag: false };

/* ═══════════════════════════════════════════════════
   LOADER
═══════════════════════════════════════════════════ */
const Loader = (() => {
  const el = document.getElementById('loader');
  const t0 = Date.now();
  let fired = false;
  const cbs = [];
  const onHide = fn => cbs.push(fn);
  const hide   = () => {
    if (fired) return;
    fired = true;
    setTimeout(() => { el.classList.add('is-hidden'); cbs.forEach(f => f()); },
      Math.max(0, LOADER_MIN_MS - (Date.now() - t0)));
  };
  return { hide, onHide };
})();

let ContentOverlay = null; // forward ref

/* ═══════════════════════════════════════════════════
   CARD SYSTEM
   init()          → place cards at final positions (scale 1)
   startAnimation  → rush inward (cluster) → pause → explode (disperse)
   createClones    → tile 80 ghost copies across 8 surrounding tiles
═══════════════════════════════════════════════════ */
const CardSystem = (() => {

  const cards = [];

  function init() {
    CARD_POSITIONS.forEach(pos => {
      const el = document.getElementById(pos.id);
      if (!el) return;
      el.style.left    = pos.x + 'px';
      el.style.top     = pos.y + 'px';
      el.style.setProperty('--card-rot', pos.rot + 'deg');
      el.style.opacity   = '0'; // Start invisible so we can fade in
      
      /* Initialize at their natural positions (no translate offset) and slightly zoomed */
      el.style.translate = '0px 0px';
      el.style.scale     = '1.1';
      
      cards.push({ el, pos });
    });
  }

  function startAnimation(onComplete) {
    const n = cards.length;
    let done = 0;

    const CLUSTER_DUR   = 750;  // Smooth inward duration
    const PAUSE_DUR     = 250;  // Pause at center
    const DISP_DUR      = 950;  // Premium outward duration
    const CLUSTER_STAG  = 30;   // Organic inward stagger
    const DISP_STAG     = 45;   // Premium outward stagger

    // Phase 1: Cluster Inward
    cards.forEach(({ el, pos }, i) => {
      const dx = SPAWN.x - (pos.x + pos.hw);
      const dy = SPAWN.y - (pos.y + pos.hh);
      const delay = i * CLUSTER_STAG;

      setTimeout(() => {
        el.style.transition =
          `translate ${CLUSTER_DUR}ms cubic-bezier(0.25, 1, 0.5, 1), ` +
          `opacity ${CLUSTER_DUR}ms ease, ` +
          `scale ${CLUSTER_DUR}ms cubic-bezier(0.25, 1, 0.5, 1)`;
        
        el.style.opacity = '1';
        el.style.translate = `${dx}px ${dy}px`;
        el.style.scale = '0.9'; // scale down slightly as they group in center
      }, delay);
    });

    // Phase 2 & 3: Pause and Disperse Outward
    const totalClusterTime = (n - 1) * CLUSTER_STAG + CLUSTER_DUR;
    const disperseStartTime = totalClusterTime + PAUSE_DUR;

    cards.forEach(({ el }, i) => {
      const delay = disperseStartTime + (i * DISP_STAG);
      setTimeout(() => {
        el.style.transition =
          `translate ${DISP_DUR}ms cubic-bezier(0.16, 1, 0.3, 1), ` +
          `scale ${DISP_DUR}ms cubic-bezier(0.16, 1, 0.3, 1)`;
        el.style.translate = '0px 0px';
        el.style.scale = '1';

        setTimeout(() => {
          el.style.transition = '';
          el.style.translate   = '';
          el.style.scale       = '';
          if (++done === n && onComplete) onComplete();
        }, DISP_DUR + 50);
      }, delay);
    });
  }

  function createClones() {
    const canvas = document.getElementById('canvas');
    TILE_CLONE_OFFSETS.forEach(([ox, oy]) => {
      CARD_POSITIONS.forEach(pos => {
        const orig = document.getElementById(pos.id);
        if (!orig) return;
        const clone = orig.cloneNode(true);
        clone.removeAttribute('id');
        clone.dataset.cardId = pos.id;
        clone.setAttribute('aria-hidden', 'true');
        clone.style.left      = (pos.x + ox) + 'px';
        clone.style.top       = (pos.y + oy) + 'px';
        clone.style.setProperty('--card-rot', pos.rot + 'deg');
        clone.style.translate  = '';
        clone.style.scale      = '1';
        clone.style.opacity    = '1';
        clone.style.transition = '';
        clone.addEventListener('click', e => {
          const href = clone.getAttribute('href');
          if (DragState.didDrag) {
            e.preventDefault();
            DragState.didDrag = false;
            return;
          }
          if (href && EXISTING_PAGES.includes(href)) {
            return; // let navigation happen
          }
          e.preventDefault();
          if (ContentOverlay) ContentOverlay.open(pos.id);
        });
        canvas.appendChild(clone);
        DriftSystem.registerClone(pos.id, clone);
      });
    });
  }

  return { init, startAnimation, createClones };
})();

/* ═══════════════════════════════════════════════════
   DRIFT SYSTEM
   Each card drifts on a Lissajous path PLUS receives an
   impulse when the canvas is panned (unique per card).
   The impulse direction is determined by ix/iy:
     positive ix  → card gets pushed WITH scroll direction
     negative ix  → card gets pushed AGAINST scroll direction
     > 1          → card moves MORE than canvas (exaggerated)
═══════════════════════════════════════════════════ */
const DriftSystem = (() => {
  const data    = new Map();
  let   rafId   = null;
  let   running = false;

  function init() {
    DRIFT_PARAMS.forEach(p => {
      const el = document.getElementById(p.id);
      if (!el) return;
      data.set(p.id, { el, clones: [], hovering: false, impX: 0, impY: 0, ...p });
      el.addEventListener('mouseenter', () => { const d=data.get(p.id); if(d) d.hovering=true;  });
      el.addEventListener('mouseleave', () => { const d=data.get(p.id); if(d) d.hovering=false; });
    });
  }

  function registerClone(id, clone) {
    const e = data.get(id);
    if (!e) return;
    e.clones.push(clone);
    clone.addEventListener('mouseenter', () => { if(e) e.hovering=true;  });
    clone.addEventListener('mouseleave', () => { if(e) e.hovering=false; });
  }

  /*
   * addImpulse(dx, dy):
   *   dx/dy = visual canvas movement direction (+ve = panned right/down)
   *   Each card applies ix/iy to decide its own reaction direction.
   */
  function addImpulse(dx, dy) {
    data.forEach(e => {
      e.impX = Math.max(-MAX_IMPULSE, Math.min(MAX_IMPULSE, e.impX + dx * e.ix * IMPULSE_FACTOR));
      e.impY = Math.max(-MAX_IMPULSE, Math.min(MAX_IMPULSE, e.impY + dy * e.iy * IMPULSE_FACTOR));
    });
  }

  function start() { running = true; tick(); }
  function stop()  { running = false; cancelAnimationFrame(rafId); }

  function tick() {
    if (!running) return;
    const t = performance.now();

    data.forEach(e => {
      /* Decay impulse toward 0 */
      e.impX *= IMPULSE_DECAY;
      e.impY *= IMPULSE_DECAY;

      /* Combine Lissajous drift + scroll impulse */
      const ox = Math.sin(t * e.fx + e.px) * e.ax + e.impX;
      const oy = Math.sin(t * e.fy + e.py) * e.ay + e.impY;
      const ts = `${ox.toFixed(2)}px ${oy.toFixed(2)}px`;

      if (!e.hovering) e.el.style.translate = ts;
      /* Clones always sync (even when original is hovered) */
      e.clones.forEach(c => { c.style.translate = ts; });
    });

    rafId = requestAnimationFrame(tick);
  }

  return { init, registerClone, addImpulse, start, stop };
})();

/* ═══════════════════════════════════════════════════
   CANVAS — drag + true multi-axis scroll + tile wrap
═══════════════════════════════════════════════════ */
const Canvas = (() => {
  const canvasEl = document.getElementById('canvas');
  const siteEl   = document.getElementById('site');

  let tx = 0, ty = 0;
  let cx = 0, cy = 0;
  let vx = 0, vy = 0;
  let rafId = null;
  let isDown = false, isDrag = false;
  let startX = 0, startY = 0, lastX = 0, lastY = 0;

  function centre() {
    cx = Math.round(window.innerWidth  / 2 - SPAWN.x);
    cy = Math.round(window.innerHeight / 2 - SPAWN.y);
    tx = cx; ty = cy;
    apply(false);
  }

  function apply(smooth) {
    canvasEl.style.transition = smooth
      ? 'transform 0.5s cubic-bezier(0.16,1,0.3,1)' : 'none';
    canvasEl.style.transform =
      `translate3d(${Math.round(tx)}px,${Math.round(ty)}px,0)`;
  }

  /* Seamless wrap — tiles look identical so no visible jump */
  function wrap() {
    if (tx > cx + TILE_W/2) tx -= TILE_W;
    if (tx < cx - TILE_W/2) tx += TILE_W;
    if (ty > cy + TILE_H/2) ty -= TILE_H;
    if (ty < cy - TILE_H/2) ty += TILE_H;
  }

  function coast() {
    cancelAnimationFrame(rafId);
    (function loop() {
      vx *= INERTIA_DECAY; vy *= INERTIA_DECAY;
      if (Math.abs(vx) < INERTIA_STOP && Math.abs(vy) < INERTIA_STOP) return;
      tx += vx; ty += vy;
      wrap(); apply(false);
      rafId = requestAnimationFrame(loop);
    })();
  }

  /* ── Pointer drag ──────────────────────────────── */
  function onDown(e) {
    if (e.button && e.button !== 0) return;
    cancelAnimationFrame(rafId);
    isDown = true; isDrag = false; DragState.didDrag = false;
    startX = lastX = e.clientX; startY = lastY = e.clientY;
    vx = vy = 0;
  }

  function onMove(e) {
    if (!isDown) return;
    if (!isDrag) {
      if (Math.abs(e.clientX - startX) <= DRAG_DEADZONE &&
          Math.abs(e.clientY - startY) <= DRAG_DEADZONE) return;
      isDrag = DragState.didDrag = true;
      siteEl.classList.add('is-dragging');
    }
    vx = e.clientX - lastX; vy = e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
    tx += vx; ty += vy;
    wrap(); apply(false);
    /* Feed drag velocity into per-card impulse */
    DriftSystem.addImpulse(vx, vy);
  }

  function onUp() {
    if (!isDown) return;
    isDown = false;
    siteEl.classList.remove('is-dragging');
    isDrag = false;
    if (DragState.didDrag) coast();
  }

  /* ── Scroll / wheel ────────────────────────────── */
  function onWheel(e) {
    e.preventDefault();
    cancelAnimationFrame(rafId);

    let dx = e.deltaX, dy = e.deltaY;
    if (e.deltaMode === 1) { dx *= 24; dy *= 24; }
    if (e.deltaMode === 2) { dx *= window.innerWidth; dy *= window.innerHeight; }

    let mx, my;

    if (Math.abs(dx) > 2) {
      /*
       * TRACKPAD — natural 2D pan: both axes simultaneously.
       * Cards react to the pan via their own ix/iy vectors.
       */
      mx = dx; my = dy;
    } else {
      /*
       * MOUSE WHEEL — fixed diagonal canvas pan (like bradyperron.com).
       * The canvas itself moves diagonally (35° = mostly right, slightly down).
       * Each card simultaneously reacts in ITS OWN direction via ix/iy,
       * so some fly left, some up, some diagonal — all at once.
       */
      const SCROLL_ANGLE = 0.61; // ~35 degrees — feels natural diagonal
      const speed = dy * 0.82;
      mx = speed * Math.cos(SCROLL_ANGLE);
      my = speed * Math.sin(SCROLL_ANGLE);
    }

    tx -= mx; ty -= my;
    wrap(); apply(false);

    /* Feed pan direction into per-card impulse — each card uses its own ix/iy */
    DriftSystem.addImpulse(mx, my);

    vx = -mx * 0.28; vy = -my * 0.28;
    coast();
  }

  function guardClicks() {
    document.querySelectorAll('.card').forEach(card => {
      card.addEventListener('click', e => {
        if (DragState.didDrag) {
          e.preventDefault(); e.stopPropagation();
          DragState.didDrag = false;
        }
      });
    });
  }

  function init() {
    centre();
    document.addEventListener('pointerdown',   onDown);
    document.addEventListener('pointermove',   onMove);
    document.addEventListener('pointerup',     onUp);
    document.addEventListener('pointercancel', onUp);
    document.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('resize', () => {
      cx = Math.round(window.innerWidth  / 2 - SPAWN.x);
      cy = Math.round(window.innerHeight / 2 - SPAWN.y);
    });
    guardClicks();
  }

  return { init };
})();

/* ═══════════════════════════════════════════════════
   CONTENT OVERLAY
═══════════════════════════════════════════════════ */
ContentOverlay = (() => {
  const overlay  = document.getElementById('content-overlay');
  const closeBtn = document.getElementById('overlay-close');
  const backBtn  = document.getElementById('overlay-back');
  const imgEl    = document.getElementById('overlay-img');
  const labelEl  = document.getElementById('overlay-label');
  const titleEl  = document.getElementById('overlay-title');
  const descEl   = document.getElementById('overlay-desc');
  const ctaEl    = document.getElementById('overlay-cta');
  let   isOpen   = false;

  function open(cardId) {
    const d = CARD_CONTENT[cardId];
    if (!d) return;
    imgEl.src           = d.img;
    imgEl.alt           = d.title;
    labelEl.textContent = d.label;
    titleEl.textContent = d.title;
    descEl.textContent  = d.desc;
    ctaEl.href          = d.ctaUrl;
    ctaEl.textContent   = d.ctaUrl.startsWith('mailto') ? 'Trimite email ↗' : 'Află mai mult ↗';
    overlay.classList.add('is-open');
    overlay.removeAttribute('aria-hidden');
    isOpen = true;
    setTimeout(() => { if (backBtn) backBtn.focus(); }, 120);
  }

  function close() {
    if (!isOpen) return;
    overlay.classList.remove('is-open');
    overlay.setAttribute('aria-hidden', 'true');
    isOpen = false;
  }

  function init() {
    document.querySelectorAll('.card:not([target="_blank"])').forEach(card => {
      const href = card.getAttribute('href');
      if (href && EXISTING_PAGES.includes(href)) {
        card.addEventListener('click', e => {
          if (DragState.didDrag) {
            e.preventDefault();
            DragState.didDrag = false;
          }
        });
        return;
      }
      card.addEventListener('click', e => {
        e.preventDefault();
        if (DragState.didDrag) { DragState.didDrag = false; return; }
        open(card.id);
      });
    });
    [closeBtn, backBtn].forEach(b => b && b.addEventListener('click', close));
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen) close(); });
    overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
  }

  return { init, open, close };
})();

/* ═══════════════════════════════════════════════════
   ABOUT MODAL
═══════════════════════════════════════════════════ */
const Modal = (() => {
  const modal    = document.getElementById('about-modal');
  const openBtn  = document.getElementById('nav-about');
  const closeBtn = document.getElementById('about-close');
  const open  = () => { modal.classList.add('is-open'); modal.removeAttribute('aria-hidden'); openBtn.setAttribute('aria-expanded','true'); closeBtn.focus(); };
  const close = () => { modal.classList.remove('is-open'); modal.setAttribute('aria-hidden','true'); openBtn.setAttribute('aria-expanded','false'); openBtn.focus(); };
  function init() {
    openBtn.addEventListener('click', open);
    closeBtn.addEventListener('click', close);
    modal.addEventListener('click', e => { if (e.target===modal) close(); });
    document.addEventListener('keydown', e => { if (e.key==='Escape' && modal.classList.contains('is-open')) close(); });
  }
  return { init };
})();

/* ═══════════════════════════════════════════════════
   BOOT
═══════════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {
  CardSystem.init();
  DriftSystem.init();
  Canvas.init();
  Modal.init();
  ContentOverlay.init();

  Loader.onHide(() => {
    /* Slight delay so loader starts fading before animation begins */
    setTimeout(() => {
      CardSystem.startAnimation(() => {
        CardSystem.createClones();
        DriftSystem.start();
        /* Fade drag hint after cards settle */
        setTimeout(() => {
          const hint = document.getElementById('drag-hint');
          if (hint) hint.classList.add('is-hidden');
        }, 2000);
      });
    }, 55);
  });

  const tryHide = () => Loader.hide();
  if (document.readyState === 'complete') tryHide();
  else { window.addEventListener('load', tryHide, { once:true }); setTimeout(tryHide, 2500); }
});
