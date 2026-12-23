/**
 * Kora Mascot Engine ("Pip")
 * --------------------------
 * Reverse-engineered techniques from rezifi.com, rebuilt cleanly from scratch:
 * 1. Zero-re-render SVG attribute diff-patcher (caches [data-r] nodes + last values)
 * 2. Parametric rounded-polygon shape morphing (cap, body, board interpolate seamlessly)
 * 3. Idle breathing + pseudorandom blinking
 * 4. Passive pointermove eye-tracking with 1600ms attention timeout
 * 5. Scroll-velocity squash/stretch & cap/board lag
 * 6. Section-aware parabolic hops, dust puff particles, speech bubbles & DOM landing bounce
 */

(() => {
  const clamp = (v, min, max) => (v < min ? min : v > max ? max : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  /**
   * 1. Parametric Rounded-Polygon Path Builder
   * Converts [[x, y, radius], ...] into an SVG `d` string with L + quadratic Q corners.
   */
  function roundedPolyPath(pts) {
    const n = pts.length;
    if (n < 3) return '';
    let d = '';
    for (let i = 0; i < n; i++) {
      const prev = pts[(i - 1 + n) % n];
      const curr = pts[i];
      const next = pts[(i + 1) % n];
      const r = curr[2] || 0;

      const v1x = prev[0] - curr[0];
      const v1y = prev[1] - curr[1];
      const v2x = next[0] - curr[0];
      const v2y = next[1] - curr[1];
      const len1 = Math.hypot(v1x, v1y) || 1;
      const len2 = Math.hypot(v2x, v2y) || 1;
      const cr = Math.min(r, len1 * 0.45, len2 * 0.45);

      const p1x = curr[0] + (v1x / len1) * cr;
      const p1y = curr[1] + (v1y / len1) * cr;
      const p2x = curr[0] + (v2x / len2) * cr;
      const p2y = curr[1] + (v2y / len2) * cr;

      d += i === 0 ? `M${p1x.toFixed(1)},${p1y.toFixed(1)}` : `L${p1x.toFixed(1)},${p1y.toFixed(1)}`;
      d += `Q${curr[0].toFixed(1)},${curr[1].toFixed(1)},${p2x.toFixed(1)},${p2y.toFixed(1)}`;
    }
    return d + 'Z';
  }

  function lerpPoly(a, b, t) {
    return a.map((pt, i) => [
      lerp(pt[0], b[i][0], t),
      lerp(pt[1], b[i][1], t),
      lerp(pt[2] || 0, b[i][2] || 0, t),
    ]);
  }

  /**
   * 2. All Morph Forms (each has 6-vertex cap, 6-vertex body, 6-vertex board)
   * Keeping identical vertex counts allows clean linear interpolation without path glitches.
   */
  const SHAPES = {
    default: {
      face: 1,
      cap: [
        [38, 44, 10], [100, 44, 0], [162, 44, 10],
        [162, 66, 10], [100, 66, 0], [38, 66, 10],
      ],
      body: [
        [44, 72, 12], [116, 72, 12], [156, 103, 14],
        [116, 134, 12], [44, 134, 12], [44, 103, 0],
      ],
      board: [
        [38, 141, 10], [100, 141, 0], [162, 141, 10],
        [162, 163, 10], [100, 163, 0], [38, 163, 10],
      ],
    },
    lens: {
      face: 0.15,
      cap: [
        [56, 38, 18], [94, 38, 18], [130, 56, 16],
        [124, 68, 10], [92, 54, 8], [62, 54, 12],
      ],
      body: [
        [54, 52, 26], [116, 52, 26], [136, 94, 28],
        [112, 130, 26], [56, 126, 26], [42, 88, 26],
      ],
      board: [
        [118, 118, 8], [134, 110, 8], [164, 146, 10],
        [152, 162, 10], [122, 128, 6], [114, 122, 6],
      ],
    },
    pen: {
      face: 0.85,
      cap: [
        [48, 26, 8], [96, 16, 8], [148, 30, 8],
        [144, 46, 8], [96, 34, 4], [52, 42, 8],
      ],
      body: [
        [72, 60, 10], [134, 54, 12], [142, 116, 10],
        [98, 152, 4], [64, 116, 12], [68, 88, 0],
      ],
      board: [
        [40, 158, 6], [96, 158, 4], [156, 158, 6],
        [156, 170, 6], [96, 170, 4], [40, 170, 6],
      ],
    },
    tick: {
      face: 0,
      cap: [
        [56, 112, 10], [72, 98, 10], [92, 120, 4],
        [82, 138, 10], [66, 126, 8], [50, 120, 8],
      ],
      body: [
        [70, 114, 8], [134, 50, 10], [154, 68, 10],
        [88, 142, 10], [70, 128, 8], [66, 120, 4],
      ],
      board: [
        [68, 144, 8], [100, 144, 0], [132, 144, 8],
        [132, 158, 8], [100, 158, 0], [68, 158, 8],
      ],
    },
    bang: {
      face: 0,
      cap: [
        [80, 32, 10], [100, 32, 0], [120, 32, 10],
        [120, 46, 8], [100, 46, 0], [80, 46, 8],
      ],
      body: [
        [82, 54, 10], [118, 54, 10], [112, 118, 8],
        [100, 120, 0], [88, 118, 8], [84, 86, 0],
      ],
      board: [
        [84, 132, 14], [100, 132, 0], [116, 132, 14],
        [116, 162, 14], [100, 162, 0], [84, 162, 14],
      ],
    },
    bars: {
      face: 0,
      cap: [
        [44, 104, 8], [60, 104, 0], [76, 104, 8],
        [76, 162, 8], [60, 162, 0], [44, 162, 8],
      ],
      body: [
        [84, 52, 8], [100, 52, 0], [116, 52, 8],
        [116, 162, 8], [100, 162, 0], [84, 162, 8],
      ],
      board: [
        [124, 78, 8], [140, 78, 0], [156, 78, 8],
        [156, 162, 8], [140, 162, 0], [124, 162, 8],
      ],
    },
    page: {
      face: 0.45,
      cap: [
        [108, 36, 4], [146, 72, 4], [146, 74, 4],
        [108, 74, 4], [106, 56, 0], [106, 36, 4],
      ],
      body: [
        [52, 36, 10], [108, 36, 2], [146, 72, 4],
        [146, 152, 10], [52, 152, 10], [52, 94, 0],
      ],
      board: [
        [68, 128, 4], [100, 128, 0], [130, 128, 4],
        [130, 138, 4], [100, 138, 0], [68, 138, 4],
      ],
    },
    shield: {
      face: 0.55,
      cap: [
        [52, 46, 8], [100, 34, 8], [148, 46, 8],
        [146, 62, 6], [100, 52, 0], [54, 62, 6],
      ],
      body: [
        [50, 58, 10], [100, 50, 0], [150, 58, 10],
        [142, 124, 14], [100, 158, 10], [58, 124, 14],
      ],
      board: [
        [72, 152, 8], [100, 166, 8], [128, 152, 8],
        [124, 162, 6], [100, 174, 6], [76, 162, 6],
      ],
    },
  };

  /**
   * 3. Zero-Re-render SVG Diff-Patcher
   */
  function createPatcher(svg) {
    const els = new Map();
    const cache = new Map();
    svg.querySelectorAll('[data-r]').forEach((el) => {
      els.set(el.getAttribute('data-r'), el);
    });
    return {
      set(part, attr, val) {
        const key = `${part}.${attr}`;
        if (cache.get(key) === val) return;
        const el = els.get(part);
        if (!el) return;
        el.setAttribute(attr, val);
        cache.set(key, val);
      },
    };
  }

  /**
   * 4. Dust particle pool
   */
  function createDustPool(nodes) {
    const particles = Array.from(nodes).map((el) => ({
      el,
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 0.45,
    }));

    return {
      puff(x, y, count = 5) {
        let spawned = 0;
        for (const p of particles) {
          if (p.active && spawned < count) continue;
          if (spawned >= count) break;
          const angle = Math.PI + (Math.random() - 0.5) * 1.9;
          const speed = 42 + Math.random() * 58;
          p.active = true;
          p.x = x + (Math.random() - 0.5) * 14;
          p.y = y - 2;
          p.vx = Math.cos(angle) * speed;
          p.vy = -18 - Math.random() * 34;
          p.life = 0;
          p.maxLife = 0.36 + Math.random() * 0.2;
          spawned++;
        }
      },
      step(dt) {
        for (const p of particles) {
          if (!p.active) continue;
          p.life += dt;
          if (p.life >= p.maxLife) {
            p.active = false;
            p.el.style.opacity = '0';
            continue;
          }
          const t = p.life / p.maxLife;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 120 * dt;
          const s = lerp(1.1, 0.25, t);
          p.el.style.opacity = (1 - t).toFixed(2);
          p.el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) scale(${s.toFixed(2)})`;
        }
      },
    };
  }

  /**
   * 5. Real DOM "Landing Bounce" (damped cosine spring on the element Pip lands on)
   */
  const activeBounces = new Map();
  function bounceElement(el, strength = 6) {
    if (!el || activeBounces.has(el)) return;
    const prev = el.style.translate;
    const start = performance.now();
    const duration = 380;
    activeBounces.set(el, true);

    function frame(now) {
      const t = (now - start) / duration;
      if (t >= 1) {
        el.style.translate = prev;
        activeBounces.delete(el);
        return;
      }
      const dy = Math.sin(t * Math.PI * 2.5) * Math.exp(-t * 4.5) * strength;
      el.style.translate = `0 ${dy.toFixed(2)}px`;
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  /**
   * 6. Main Mascot Controller
   */
  window.createPipMascot = function createPipMascot(options) {
    const sprite = options.sprite;
    const svg = options.svg;
    const wordsEl = options.wordsEl;
    const dust = createDustPool(options.dustNodes);
    const patch = createPatcher(svg);
    const onTelemetry = options.onTelemetry || (() => {});

    // Anchor coordinates in document space (bottom-center "feet")
    const state = {
      x: 240,
      y: 260,
      size: 62,
      targetSize: 62,
      facing: 1,
      rotation: 0,
      squash: 1,
      lean: 0,

      // Hop interpolation
      hopping: false,
      hopT: 1,
      hopDur: 0.55,
      hopHeight: 54,
      fromX: 240,
      fromY: 260,
      toX: 240,
      toY: 260,
      landEl: null,
      flipOnHop: false,

      // Morphing
      morphFrom: 'default',
      morphTo: 'default',
      morphT: 1,
      forcedMorph: null,
      lastAutoMorph: 'default',

      // Expressions
      mouth: 'smile', // smile | o | flat | grin
      action: 'read',
      section: 'hero',
      words: '',
      wordsTimer: 0,

      // Blink
      nextBlink: 2.2,
      blinkT: 0,

      // Pointer tracking (1600ms TTL)
      pointerX: 0,
      pointerY: 0,
      pointerUntil: 0,
      lookX: 0,
      lookY: 0,

      // Click reactions
      reaction: null,
      reactionT: 0,
      reactionIndex: 0,
      ctaCooldown: 0,

      // Scroll velocity
      prevScrollY: window.scrollY,
      scrollVel: 0,
    };

    const REACTIONS = ['gasp', 'bonk', 'tip', 'bounce', 'charge'];

    function setMorph(name) {
      const next = SHAPES[name] ? name : 'default';
      if (state.morphTo === next) return;
      state.morphFrom = state.morphTo;
      state.morphTo = next;
      state.morphT = 0;
    }

    function say(text, duration = 2.6) {
      state.words = text;
      state.wordsTimer = duration;
      if (text) {
        wordsEl.textContent = text;
        wordsEl.classList.add('is-on');
      } else {
        wordsEl.classList.remove('is-on');
      }
    }

    function getAnchorPos(el, alignX = 0.5, offsetY = 0) {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        x: r.left + window.scrollX + r.width * alignX,
        y: r.top + window.scrollY + offsetY,
      };
    }

    function hopTo(el, opts = {}) {
      const pos = getAnchorPos(el, opts.alignX ?? 0.5, opts.offsetY ?? 2);
      if (!pos) return;
      const dist = Math.hypot(pos.x - state.x, pos.y - state.y);
      if (dist < 10 && !opts.force) return;

      state.fromX = state.x;
      state.fromY = state.y;
      state.toX = pos.x;
      state.toY = pos.y;
      state.facing = pos.x >= state.x ? 1 : -1;
      state.hopT = 0;
      state.hopDur = opts.duration ?? clamp(0.38 + dist / 1400, 0.36, 0.78);
      state.hopHeight = opts.height ?? clamp(28 + dist * 0.12, 26, 92);
      state.hopping = true;
      state.landEl = el;
      state.flipOnHop = Boolean(opts.flip);
      if (opts.size) state.targetSize = opts.size;
      if (opts.morph) {
        state.lastAutoMorph = opts.morph;
        if (!state.forcedMorph) setMorph(opts.morph);
      }
      if (opts.action) state.action = opts.action;
      if (opts.mouth) state.mouth = opts.mouth;
      if (opts.say !== undefined) say(opts.say, opts.sayDur ?? 2.8);
      dust.puff(state.x, state.y, 4);
    }

    function triggerReaction(name) {
      state.reaction = name;
      state.reactionT = 0;
      if (name === 'gasp') state.mouth = 'o';
      if (name === 'tip') say('At your service', 1.8);
      if (name === 'bounce') dust.puff(state.x, state.y, 5);
      if (name === 'charge') say('Zoom!', 1.1);
    }

    // Input listeners
    window.addEventListener(
      'pointermove',
      (e) => {
        state.pointerX = e.pageX;
        state.pointerY = e.pageY;
        state.pointerUntil = performance.now() + 1600;
      },
      { passive: true }
    );

    sprite.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      const name = REACTIONS[state.reactionIndex % REACTIONS.length];
      state.reactionIndex++;
      triggerReaction(name);
    });

    document.querySelectorAll('.cta-primary').forEach((btn) => {
      btn.addEventListener('pointerenter', () => {
        if (performance.now() < state.ctaCooldown) return;
        state.ctaCooldown = performance.now() + 1800;
        triggerReaction('bounce');
      });
      btn.addEventListener('click', () => {
        triggerReaction('win');
      });
    });

    // Animation loop
    let lastTime = performance.now();
    let hudTick = 0;

    function tick(now) {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const tSec = now / 1000;

      // 1. Scroll velocity squash & stretch
      const curScrollY = window.scrollY;
      const rawVel = dt > 0 ? (curScrollY - state.prevScrollY) / dt : 0;
      state.prevScrollY = curScrollY;
      state.scrollVel = lerp(state.scrollVel, rawVel, 0.16);
      const velMag = clamp(state.scrollVel / 1800, -1, 1);

      // 2. Update hop trajectory
      let arcY = 0;
      let hopRot = 0;
      if (state.hopping) {
        state.hopT += dt / state.hopDur;
        if (state.hopT >= 1) {
          state.hopT = 1;
          state.hopping = false;
          state.x = state.toX;
          state.y = state.toY;
          dust.puff(state.x, state.y, 6);
          if (state.landEl) bounceElement(state.landEl, 5.5);
          state.squash = 0.78;
        } else {
          const e = easeInOutCubic(state.hopT);
          state.x = lerp(state.fromX, state.toX, e);
          state.y = lerp(state.fromY, state.toY, e);
          arcY = -Math.sin(state.hopT * Math.PI) * state.hopHeight;
          if (state.flipOnHop) hopRot = state.hopT * 360 * state.facing;
        }
      }

      // Smooth size lerp
      state.size = lerp(state.size, state.targetSize, 0.1);

      // 3. Morph interpolation with slight overshoot
      if (state.morphT < 1) {
        state.morphT = Math.min(1, state.morphT + dt * 2.9);
      }
      const mt = easeOutCubic(state.morphT);
      const fromShape = SHAPES[state.morphFrom] || SHAPES.default;
      const toShape = SHAPES[state.morphTo] || SHAPES.default;

      // 4. Idle breathing + scroll velocity + reactions
      const breathe = Math.sin(tSec * 2.9) * 0.028;
      const sway = Math.sin(tSec * 1.7) * 2.4;
      let reactY = 0;
      let reactRot = 0;
      let reactSquash = 1;
      let capExtraY = 0;
      let capExtraRot = 0;

      if (state.reaction) {
        state.reactionT += dt;
        const rt = state.reactionT;
        if (state.reaction === 'bounce' && rt < 0.55) {
          reactY = -Math.abs(Math.sin((rt / 0.55) * Math.PI * 2)) * 24 * (1 - rt / 0.55);
          reactSquash = 1 + Math.sin((rt / 0.55) * Math.PI * 4) * 0.1;
        } else if (state.reaction === 'win' && rt < 0.7) {
          reactY = -Math.sin((rt / 0.7) * Math.PI) * 52;
          reactRot = easeOutCubic(rt / 0.7) * 360;
        } else if (state.reaction === 'bonk' && rt < 0.45) {
          reactSquash = 0.7 + Math.sin((rt / 0.45) * Math.PI) * 0.35;
          reactY = 4 * (1 - rt / 0.45);
        } else if (state.reaction === 'tip' && rt < 0.85) {
          capExtraY = -Math.sin((rt / 0.85) * Math.PI) * 18;
          capExtraRot = Math.sin((rt / 0.85) * Math.PI) * 16;
        } else if (state.reaction === 'gasp' && rt < 0.55) {
          reactY = -Math.sin((rt / 0.55) * Math.PI) * 16;
          reactSquash = 1.12;
        } else if (state.reaction === 'charge' && rt < 0.5) {
          reactRot = Math.sin(rt * 34) * 8;
        } else {
          state.reaction = null;
        }
      }

      state.squash = lerp(state.squash, 1 + Math.abs(velMag) * 0.14 + breathe, 0.18);
      const sx = (1 / Math.sqrt(Math.max(0.65, state.squash * reactSquash))) * (state.size / 187);
      const sy = state.squash * reactSquash * (state.size / 187);
      const totalRot = sway + hopRot + reactRot + velMag * 8;

      // 5. Blink timer
      state.nextBlink -= dt;
      let blinkClosed = 0;
      if (state.nextBlink <= 0) {
        state.blinkT += dt;
        if (state.blinkT < 0.15) {
          blinkClosed = Math.sin((state.blinkT / 0.15) * Math.PI);
        } else {
          state.blinkT = 0;
          state.nextBlink = 2.2 + Math.random() * 2.1;
        }
      }

      // 6. Cursor Eye Tracking (with 1600ms timeout)
      const trackingPointer = now < state.pointerUntil;
      let targetLookX = 0;
      let targetLookY = 0;
      if (trackingPointer) {
        const dx = state.pointerX - state.x;
        const dy = state.pointerY - (state.y - state.size * 0.48);
        const dist = Math.hypot(dx, dy) || 1;
        const mag = clamp(dist / 90, 0, 1) * 4.2;
        targetLookX = (dx / dist) * mag * state.facing;
        targetLookY = (dy / dist) * mag;
      } else if (state.action === 'read') {
        targetLookX = Math.sin(tSec * 3.4) * 3.2;
        targetLookY = 1.6;
      } else if (state.action === 'pen') {
        targetLookX = 1.8;
        targetLookY = 3.2;
      }
      state.lookX = lerp(state.lookX, targetLookX, 0.2);
      state.lookY = lerp(state.lookY, targetLookY, 0.2);

      // 7. Patch SVG parts (only mutates DOM when values change!)
      const capD = roundedPolyPath(lerpPoly(fromShape.cap, toShape.cap, mt));
      const bodyD = roundedPolyPath(lerpPoly(fromShape.body, toShape.body, mt));
      const boardD = roundedPolyPath(lerpPoly(fromShape.board, toShape.board, mt));

      const capLag = -velMag * 12 + Math.sin(tSec * 2.9 - 0.5) * 2.2 + capExtraY;
      const boardLag = velMag * 10;

      patch.set('capShape', 'd', capD);
      patch.set('bodyShape', 'd', bodyD);
      patch.set('boardShape', 'd', boardD);

      patch.set('capFly', 'transform', `translate(0 ${capLag.toFixed(1)}) rotate(${capExtraRot.toFixed(1)} 100 55)`);
      patch.set('boardFly', 'transform', `translate(0 ${boardLag.toFixed(1)})`);

      const faceOpacity = lerp(fromShape.face, toShape.face, mt);
      patch.set('face', 'opacity', faceOpacity.toFixed(2));

      // Pupils & glints
      patch.set('pupilL', 'cx', (76 + state.lookX).toFixed(1));
      patch.set('pupilL', 'cy', (96 + state.lookY).toFixed(1));
      patch.set('glintL', 'cx', (78 + state.lookX).toFixed(1));
      patch.set('glintL', 'cy', (93.5 + state.lookY).toFixed(1));

      patch.set('pupilR', 'cx', (110 + state.lookX).toFixed(1));
      patch.set('pupilR', 'cy', (96 + state.lookY).toFixed(1));
      patch.set('glintR', 'cx', (112 + state.lookX).toFixed(1));
      patch.set('glintR', 'cy', (93.5 + state.lookY).toFixed(1));

      // Blink eyelids
      const lidH = (blinkClosed * 22).toFixed(1);
      patch.set('lidL', 'd', blinkClosed > 0.05 ? `M64,85 h24 v${lidH} h-24 Z` : '');
      patch.set('lidR', 'd', blinkClosed > 0.05 ? `M98,85 h24 v${lidH} h-24 Z` : '');

      // Mouth expressions
      const activeMouth = Math.abs(velMag) > 0.25 ? 'o' : state.mouth;
      let mouthD = 'M86 112 Q93 118 100 112';
      if (activeMouth === 'o') mouthD = 'M90 114 A4 4 0 1 0 98 114 A4 4 0 1 0 90 114';
      else if (activeMouth === 'flat') mouthD = 'M86 114 L100 114';
      else if (activeMouth === 'grin') mouthD = 'M83 111 Q93 123 103 111';
      patch.set('mouth', 'd', mouthD);

      // 8. Position sprite container in document space (feet anchor = 49% 85%)
      const drawX = state.x - 220 * 0.49;
      const drawY = state.y - 220 * 0.85 + arcY + reactY;
      sprite.style.transform = `translate3d(${drawX.toFixed(1)}px, ${drawY.toFixed(1)}px, 0) rotate(${totalRot.toFixed(1)}deg) scale(${(sx * state.facing).toFixed(3)}, ${sy.toFixed(3)})`;

      // 9. Speech bubble tracking
      if (state.wordsTimer > 0) {
        state.wordsTimer -= dt;
        if (state.wordsTimer <= 0) wordsEl.classList.remove('is-on');
      }
      const wx = state.x + state.size * 0.46;
      const wy = state.y - state.size * 0.92 + arcY + reactY;
      wordsEl.style.transform = `translate3d(${wx.toFixed(1)}px, ${wy.toFixed(1)}px, 0)`;

      // 10. Dust particles
      dust.step(dt);

      // 11. Throttled HUD telemetry
      hudTick += dt;
      if (hudTick > 0.1) {
        hudTick = 0;
        onTelemetry({
          section: state.section,
          morph: state.morphTo,
          action: state.action,
          vel: state.scrollVel,
          trackingPointer,
        });
      }

      requestAnimationFrame(tick);
    }

    requestAnimationFrame(tick);

    return {
      hopTo,
      setMorph,
      setSection(name) {
        state.section = name;
      },
      setForcedMorph(name) {
        state.forcedMorph = name === 'auto' ? null : name;
        if (state.forcedMorph) {
          setMorph(state.forcedMorph);
        } else {
          setMorph(state.lastAutoMorph || 'default');
        }
      },
      say,
      triggerReaction,
      snapTo(el, opts = {}) {
        const pos = getAnchorPos(el, opts.alignX ?? 0.5, opts.offsetY ?? 0);
        if (!pos) return;
        state.x = pos.x;
        state.y = pos.y;
        state.size = opts.size ?? 62;
        state.targetSize = opts.size ?? 62;
      },
    };
  };
})();
