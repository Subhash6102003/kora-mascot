/**
 * Kora Single-Page Choreography & Interactive Background Lattice
 * Connects scrolling sections to Pip's per-section activities and morph states.
 */

(() => {
  // 1. Separate lightweight 24px grid cell highlight under pointer
  const latticeEl = document.getElementById('lattice-highlight');
  const GRID = 24;
  window.addEventListener(
    'pointermove',
    (e) => {
      const gx = Math.floor(e.clientX / GRID) * GRID;
      const gy = Math.floor(e.clientY / GRID) * GRID;
      latticeEl.style.transform = `translate3d(${gx}px, ${gy}px, 0)`;
      latticeEl.style.opacity = '1';
    },
    { passive: true }
  );
  window.addEventListener('pointerleave', () => {
    latticeEl.style.opacity = '0';
  });

  // 2. Telemetry HUD bindings
  const hudToggle = document.getElementById('hud-toggle');
  const hudPanel = document.getElementById('hud-panel');
  const hudMini = document.getElementById('hud-mini');
  const hudSection = document.getElementById('hud-section');
  const hudMorph = document.getElementById('hud-morph');
  const hudAction = document.getElementById('hud-action');
  const hudVel = document.getElementById('hud-vel');
  const hudEye = document.getElementById('hud-eye');

  hudToggle.addEventListener('click', () => {
    const open = hudPanel.hasAttribute('hidden');
    if (open) hudPanel.removeAttribute('hidden');
    else hudPanel.setAttribute('hidden', '');
    hudToggle.setAttribute('aria-expanded', String(open));
  });

  // 3. Instantiate Pip mascot
  const pip = window.createPipMascot({
    sprite: document.getElementById('pip-sprite'),
    svg: document.getElementById('pip-svg'),
    wordsEl: document.getElementById('pip-words'),
    dustNodes: document.querySelectorAll('.pip-dust'),
    onTelemetry(t) {
      hudMini.textContent = `${t.section} • ${t.morph}`;
      hudSection.textContent = t.section;
      hudMorph.textContent = t.morph;
      hudAction.textContent = t.action;
      hudVel.textContent = `${t.vel.toFixed(0)} px/s`;
      hudEye.textContent = t.trackingPointer ? 'pointer' : 'auto';
    },
  });

  // Morph tester buttons in HUD
  document.querySelectorAll('.hud-morph-grid .chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.hud-morph-grid .chip').forEach((c) => c.classList.remove('is-active'));
      chip.classList.add('is-active');
      pip.setForcedMorph(chip.getAttribute('data-morph'));
    });
  });

  // Start snapped cleanly to the hero birth mark
  const heroInbox = document.getElementById('hero-card-inbox');
  pip.snapTo(heroInbox, { alignX: 0.78, offsetY: 0, size: 62 });

  // 4. Hero live automation helpers
  const heroLabel = document.getElementById('hero-stage-label');
  const heroScore = document.getElementById('hero-score');
  const heroSteps = [
    document.getElementById('hero-step-read'),
    document.getElementById('hero-step-tag'),
    document.getElementById('hero-step-fill'),
  ];
  const heroLines = [document.getElementById('hero-line-1'), document.getElementById('hero-line-2')];
  const heroFields = [
    document.getElementById('hero-field-vendor'),
    document.getElementById('hero-field-cat'),
    document.getElementById('hero-field-tax'),
    document.getElementById('hero-field-status'),
  ];

  function resetHeroUI() {
    heroSteps.forEach((s) => s.classList.remove('is-active'));
    heroLines.forEach((l) => l.classList.remove('is-tagged'));
    heroFields.forEach((f) => {
      f.classList.remove('is-active');
      f.querySelector('.form-val').textContent = '—';
    });
    heroScore.textContent = '62 → 98';
  }

  /**
   * 5. Section Showreels
   * Every single section has its own repeating sequence of hops, morphs, and UI actions.
   */
  const SHOWREELS = {
    hero: [
      () => {
        resetHeroUI();
        heroLabel.textContent = '01 • READING INVOICE';
        heroSteps[0].classList.add('is-active');
        pip.hopTo(heroInbox, { alignX: 0.76, morph: 'default', action: 'read', mouth: 'flat', size: 62, say: '' });
      },
      () => {
        heroLabel.textContent = '02 • TAGGING LINES';
        heroSteps[0].classList.remove('is-active');
        heroSteps[1].classList.add('is-active');
        heroLines[0].classList.add('is-tagged');
        heroLines[1].classList.add('is-tagged');
        heroScore.textContent = '89 → 98';
        pip.hopTo(heroInbox, { alignX: 0.28, offsetY: 54, morph: 'pen', action: 'pen', mouth: 'smile', size: 58 });
      },
      () => {
        heroLabel.textContent = '03 • SETTLING FIELDS';
        heroSteps[1].classList.remove('is-active');
        heroSteps[2].classList.add('is-active');
        heroFields[0].classList.add('is-active');
        heroFields[0].querySelector('.form-val').textContent = heroFields[0].querySelector('.form-val').dataset.fill;
        pip.hopTo(heroFields[0], { alignX: 0.96, morph: 'default', action: 'hop', size: 50 });
      },
      () => {
        heroFields[0].classList.remove('is-active');
        heroFields[1].classList.add('is-active');
        heroFields[1].querySelector('.form-val').textContent = heroFields[1].querySelector('.form-val').dataset.fill;
        heroFields[2].querySelector('.form-val').textContent = heroFields[2].querySelector('.form-val').dataset.fill;
        pip.hopTo(heroFields[1], { alignX: 0.96, morph: 'default', action: 'hop', size: 50 });
      },
      () => {
        heroFields[1].classList.remove('is-active');
        heroFields[3].classList.add('is-active');
        heroFields[3].querySelector('.form-val').textContent = heroFields[3].querySelector('.form-val').dataset.fill;
        heroScore.textContent = '98 / 100';
        heroLabel.textContent = 'READY • VERIFIED';
        pip.hopTo(heroFields[3], { alignX: 0.96, morph: 'tick', action: 'done', mouth: 'grin', size: 54, flip: true, say: 'Verified!', sayDur: 1.9 });
      },
    ],

    capture: [
      () => {
        pip.hopTo(document.getElementById('cap-row-1'), { alignX: 0.96, morph: 'lens', action: 'scan', mouth: 'flat', size: 58, say: 'Scanning…', sayDur: 1.6 });
      },
      () => {
        pip.hopTo(document.getElementById('cap-row-2'), { alignX: 0.96, morph: 'bang', action: 'flag', mouth: 'o', size: 58, say: 'Duplicate!', sayDur: 2.1 });
      },
      () => {
        pip.hopTo(document.getElementById('cap-row-3'), { alignX: 0.96, morph: 'tick', action: 'approve', mouth: 'grin', size: 56, say: 'All clear', sayDur: 1.6 });
      },
      () => {
        pip.hopTo(document.getElementById('capture-cta'), { alignX: 0.5, morph: 'default', action: 'invite', mouth: 'grin', size: 60, flip: true, say: 'Try sync', sayDur: 2.0 });
      },
    ],

    ledger: [
      () => {
        pip.hopTo(document.getElementById('ledger-doc'), { alignX: 0.88, morph: 'page', action: 'open', mouth: 'smile', size: 62, say: 'Ledger open', sayDur: 1.8 });
      },
      () => {
        pip.hopTo(document.getElementById('ledger-row-1'), { alignX: 0.72, morph: 'pen', action: 'pen', mouth: 'smile', size: 56 });
      },
      () => {
        pip.hopTo(document.getElementById('ledger-row-2'), { alignX: 0.44, morph: 'pen', action: 'pen', mouth: 'grin', size: 56 });
      },
      () => {
        pip.hopTo(document.getElementById('ledger-state'), { alignX: 0.5, morph: 'tick', action: 'balanced', mouth: 'grin', size: 56, say: 'Balanced!', sayDur: 1.9 });
      },
    ],

    cashflow: [
      () => {
        pip.hopTo(document.getElementById('cf-bar-2'), { alignX: 0.5, offsetY: 60, morph: 'bars', action: 'chart', size: 60, say: 'Tracking burn', sayDur: 1.8 });
      },
      () => {
        pip.hopTo(document.getElementById('cf-bar-4'), { alignX: 0.5, offsetY: 36, morph: 'bars', action: 'chart', size: 62 });
      },
      () => {
        pip.hopTo(document.getElementById('cf-bar-6'), { alignX: 0.5, offsetY: 6, morph: 'tick', action: 'peak', mouth: 'grin', size: 64, flip: true, say: '+18.4% MoM', sayDur: 2.2 });
      },
    ],

    forecast: [
      () => {
        pip.hopTo(document.getElementById('sc-card-1'), { alignX: 0.8, morph: 'lens', action: 'compare', size: 58, say: '18.2 mo', sayDur: 1.4 });
      },
      () => {
        pip.hopTo(document.getElementById('sc-card-3'), { alignX: 0.8, morph: 'lens', action: 'compare', size: 58, say: '15.9 mo', sayDur: 1.4 });
      },
      () => {
        pip.hopTo(document.getElementById('sc-card-2'), { alignX: 0.82, morph: 'default', action: 'eureka', mouth: 'grin', size: 66, flip: true, say: 'Best fit!', sayDur: 2.3 });
      },
    ],

    security: [
      () => {
        pip.hopTo(document.getElementById('security-shield-tile'), { alignX: 0.86, morph: 'shield', action: 'protect', mouth: 'smile', size: 68, say: 'Encrypted', sayDur: 2.2 });
      },
      () => {
        pip.hopTo(document.getElementById('security-tile-2'), { alignX: 0.84, morph: 'page', action: 'export', mouth: 'smile', size: 60, say: 'Yours always', sayDur: 2.0 });
      },
    ],

    faq: [
      () => {
        pip.hopTo(document.getElementById('faq-perch'), { alignX: 0.72, morph: 'default', action: 'read', mouth: 'flat', size: 62, say: 'Reading…', sayDur: 1.8 });
      },
      () => {
        pip.hopTo(document.getElementById('faq-perch'), { alignX: 0.25, morph: 'default', action: 'read', mouth: 'smile', size: 62, say: '' });
      },
    ],

    closing: [
      () => {
        pip.hopTo(document.getElementById('closing-cta'), { alignX: 0.5, morph: 'default', action: 'ready', mouth: 'grin', size: 84, flip: true, say: "I'm ready!", sayDur: 3.2 });
      },
      () => {
        pip.triggerReaction('tip');
      },
    ],
  };

  // 6. Scroll-linked section switcher with 140ms settle debounce
  const sections = Array.from(document.querySelectorAll('section[data-section]'));
  const navLinks = Array.from(document.querySelectorAll('.nav-links a'));
  let activeSection = null;
  let stepIndex = 0;
  let reelTimer = null;
  let settleTimer = null;

  function runSectionReel(name) {
    if (reelTimer) clearInterval(reelTimer);
    activeSection = name;
    stepIndex = 0;
    pip.setSection(name);

    // Highlight active nav link
    navLinks.forEach((a) => {
      a.classList.toggle('is-active', a.getAttribute('href') === `#${name}`);
    });

    const steps = SHOWREELS[name] || [];
    if (!steps.length) return;
    steps[0]();
    reelTimer = setInterval(() => {
      stepIndex = (stepIndex + 1) % steps.length;
      steps[stepIndex]();
    }, 2400);
  }

  function detectActiveSection() {
    const triggerY = window.scrollY + window.innerHeight * 0.58;
    let match = sections[0];
    for (const sec of sections) {
      if (sec.offsetTop <= triggerY) match = sec;
    }
    const name = match ? match.getAttribute('data-section') : 'hero';
    if (name !== activeSection) {
      runSectionReel(name);
    }
  }

  window.addEventListener(
    'scroll',
    () => {
      clearTimeout(settleTimer);
      settleTimer = setTimeout(detectActiveSection, 120);
    },
    { passive: true }
  );

  // Boot first section immediately
  detectActiveSection();
})();
