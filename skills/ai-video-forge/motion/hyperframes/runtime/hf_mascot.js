/* HyperFrames IslamBot Mascot Runtime — Animated States, Walk, Laser Beam, Antenna Glow, Spring */
(function () {
  'use strict';

  const PALETTE = {
    B: '#0C68E9',
    O: '#F97316',
    W: '#FFFFFF',
    D: '#0F172A',
    K: '#1E293B',
    G: '#22C55E',
    R: '#EF4444',
    '.': 'transparent'
  };

  const MATRICES = {
    idle: [
      '.....OO.........',
      '.....OO.........',
      '....OOOO........',
      '..BBBBBBBB......',
      '.BBBBBBBBBB.....',
      '.BBOOBBOOBB.....',
      '.BBOOBBOOBB.....',
      '.BBBBBBBBBB.....',
      '.BBBBWWBBBB.....',
      '..BBBBBBBB......',
      '...DDDDDD.......',
      '..DDDDDDDD......',
      '..DD.DD.DD......',
      '..OO....OO......'
    ],
    idle_blink: [
      '.....OO.........',
      '.....OO.........',
      '....OOOO........',
      '..BBBBBBBB......',
      '.BBBBBBBBBB.....',
      '.BBBBBBBBBB.....',
      '.BBOOBBOOBB.....',
      '.BBBBBBBBBB.....',
      '.BBBBWWBBBB.....',
      '..BBBBBBBB......',
      '...DDDDDD.......',
      '..DDDDDDDD......',
      '..DD.DD.DD......',
      '..OO....OO......'
    ],
    pop: [
      '....OOOO........',
      '.....OO.........',
      '...OOOOOO.......',
      '..BBBBBBBB......',
      '.BBBBBBBBBB.....',
      '.BOOOBOOOOB.....',
      '.BOOOBOOOOB.....',
      '.BBBBBBBBBB.....',
      '.BBBWWWWBBB.....',
      '..BBBBBBBB......',
      '...DDDDDD.......',
      '..DDDDDDDD......',
      '..DD.DD.DD......',
      '..OOOOOOOO......'
    ],
    pointing_right: [
      '.....OO.........',
      '.....OO.........',
      '....OOOO........',
      '..BBBBBBBB......',
      '.BBBBBBBBBB.....',
      '.BBOOBBOOBB.....',
      '.BBOOBBOOBB.....',
      '.BBBBBBBBBB.....',
      '.BBBBWWBBBB.....',
      '..BBBBBBBB.OO...',
      '...DDDDDD.OOOOO.',
      '..DDDDDDDD..OO..',
      '..DD.DD.DD......',
      '..OO....OO......'
    ],
    pointing_left: [
      '.....OO.........',
      '.....OO.........',
      '....OOOO........',
      '..BBBBBBBB......',
      '.BBBBBBBBBB.....',
      '.BBOOBBOOBB.....',
      '.BBOOBBOOBB.....',
      '.BBBBBBBBBB.....',
      '.BBBBWWBBBB.....',
      '...OO.BBBBBBBB..',
      '.OOOOO.DDDDDD...',
      '..OO..DDDDDDDD..',
      '......DD.DD.DD..',
      '......OO....OO..'
    ],
    thinking: [
      '....OOOO........',
      '....OOOO........',
      '...OOOOOO.......',
      '..BBBBBBBB......',
      '.BBBBBBBBBB.....',
      '.BB.OBB.OBB.....',
      '.BBO.BBO.BB.....',
      '.BBBBBBBBBB.....',
      '..BBBDDDBB......',
      '..BBBBBBBB......',
      '...DDDDDD.......',
      '..DDDDDDDD......',
      '..DD.DD.DD......',
      '..OO....OO......'
    ],
    shock: [
      '....RRRR........',
      '.....RR.........',
      '...OOOOOO.......',
      '..BBBBBBBB......',
      '.BOOOOOOOOB.....',
      '.BO.OO.OO.B.....',
      '.BO.OO.OO.B.....',
      '.BOOOOOOOOB.....',
      '.BBBODDOBBB.....',
      '..BBODDOBB......',
      '...DDDDDD.......',
      '..DDDDDDDD......',
      '..DD.DD.DD......',
      '..RR....RR......'
    ],
    celebrate: [
      '....OOOO........',
      '.....OO.........',
      '...OOOOOO.......',
      '..BBBBBBBB......',
      '.BBBBBBBBBB.....',
      '.BBO.BBO.BB.....',
      '.B.OOB.OOBB.....',
      '.BBBBBBBBBB.....',
      '.BBWWWWWWBB.....',
      'OO.BBBBBB.OO....',
      'OOOO.DD.OOOO....',
      '.OO.DDDD.OO.....',
      '...DD..DD.......',
      '..OOOOOOOO......'
    ],
    walk_1: [
      '.....OO.........',
      '.....OO.........',
      '....OOOO........',
      '..BBBBBBBB......',
      '.BBBBBBBBBB.....',
      '.BBOOBBOOBB.....',
      '.BBOOBBOOBB.....',
      '.BBBBBBBBBB.....',
      '.BBBBWWBBBB.....',
      '..BBBBBBBB......',
      '...DDDDDD.......',
      '..DDDDDDDD......',
      '..DDDD...DD.....',
      '..OOOO....OO....'
    ],
    walk_2: [
      '.....OO.........',
      '.....OO.........',
      '....OOOO........',
      '..BBBBBBBB......',
      '.BBBBBBBBBB.....',
      '.BBOOBBOOBB.....',
      '.BBOOBBOOBB.....',
      '.BBBBBBBBBB.....',
      '.BBBBWWBBBB.....',
      '..BBBBBBBB......',
      '...DDDDDD.......',
      '..DDDDDDDD......',
      '....DD...DDDD...',
      '....OO....OOOO..'
    ]
  };

  const GLOW_STATES = new Set(['pop', 'thinking', 'celebrate', 'shock']);

  function springEase(p) {
    if (p <= 0) return 0;
    if (p >= 1) return 1;
    return 1 - Math.exp(-8.5 * p) * Math.cos(14 * p) * (1 - p);
  }

  function getMascotSVG(state, width, height) {
    const activeMatrix = MATRICES[state] || MATRICES.idle;
    const cols = activeMatrix[0].length;
    const rows = activeMatrix.length;
    const w = width || cols * 12;
    const h = height || rows * 12;
    let rects = '';
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const ch = activeMatrix[r][c];
        const color = PALETTE[ch];
        if (color && color !== 'transparent') {
          rects += `<rect x="${c}" y="${r}" width="1.03" height="1.03" fill="${color}" />`;
        }
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${cols} ${rows}" width="${w}" height="${h}" shape-rendering="crispEdges">${rects}</svg>`;
  }

  function resolvePosCoords(pos) {
    if (pos && typeof pos === 'object' && typeof pos.x === 'number') {
      return { x: pos.x, y: pos.y };
    }
    switch (pos) {
      case 'top-left':
        return { x: 170, y: 270 };
      case 'bottom-right':
        return { x: 850, y: 1320 };
      case 'bottom-left':
        return { x: 170, y: 1320 };
      case 'center':
        return { x: 540, y: 480 };
      case 'top-right':
      default:
        return { x: 850, y: 270 };
    }
  }

  function resolvePosStyle(pos) {
    if (pos && typeof pos === 'object' && typeof pos.x === 'number') {
      return { left: `${pos.x}px`, top: `${pos.y}px`, transform: 'translate(-50%, -50%)' };
    }
    switch (pos) {
      case 'top-left':
        return { top: '180px', left: '80px' };
      case 'bottom-right':
        return { bottom: '470px', right: '140px' };
      case 'bottom-left':
        return { bottom: '470px', left: '80px' };
      case 'center':
        return { top: '420px', left: '50%', transform: 'translateX(-50%)' };
      case 'top-right':
      default:
        return { top: '180px', right: '140px' };
    }
  }

  function renderMascot(hostEl, cfg, tl, dur) {
    if (!hostEl || !cfg) return null;
    const initialState = String(cfg.state || (cfg.walk ? 'walk' : 'idle'));
    const scale = Number(cfg.scale || 1);
    const size = Math.round(180 * scale);
    const svgH = Math.round(size * (14 / 16));
    const pos = cfg.pos || 'top-right';
    const facing = cfg.facing === 'left' ? 'left' : 'right';
    const bubbleText = cfg.bubble ? String(cfg.bubble) : '';
    const isWalk = Boolean(cfg.walk || cfg.from || cfg.to || initialState === 'walk');
    const statesList = Array.isArray(cfg.states) ? cfg.states : [];

    // Collect all SVG states to pre-mount
    const neededStates = new Set();
    if (isWalk) {
      neededStates.add('walk_1');
      neededStates.add('walk_2');
    } else {
      neededStates.add(MATRICES[initialState] ? initialState : 'idle');
    }
    if (initialState === 'idle' || initialState === 'pop' || statesList.some((s) => s.state === 'idle')) {
      neededStates.add('idle');
      neededStates.add('idle_blink');
    }
    for (const s of statesList) {
      if (s && s.state === 'walk') {
        neededStates.add('walk_1');
        neededStates.add('walk_2');
      } else if (s && s.state && MATRICES[s.state]) {
        neededStates.add(s.state);
      }
    }

    const wrap = document.createElement('div');
    wrap.className = 'hf-mascot-wrap';
    if (!cfg.inline) {
      Object.assign(wrap.style, resolvePosStyle(pos));
    }

    if (bubbleText) {
      const bubble = document.createElement('div');
      bubble.className = 'hf-mascot-bubble hf-kinetic-ar';
      bubble.setAttribute('dir', 'rtl');
      bubble.textContent = bubbleText;
      wrap.appendChild(bubble);
    }

    const bot = document.createElement('div');
    bot.className = 'hf-mascot-bot';

    // Antenna glow bloom
    const glow = document.createElement('div');
    glow.className = 'hf-mascot-glow';
    if (initialState === 'shock') glow.classList.add('is-alert');
    glow.style.opacity = GLOW_STATES.has(initialState) ? '0.65' : '0';
    bot.appendChild(glow);

    // Flip container for facing direction (doesn't flip speech bubble)
    const spriteBox = document.createElement('div');
    spriteBox.className = 'hf-mascot-sprites';
    spriteBox.style.width = `${size}px`;
    spriteBox.style.height = `${svgH}px`;
    if (facing === 'left') {
      spriteBox.style.transform = 'scaleX(-1)';
    }

    const layerMap = {};
    const firstActive = isWalk ? 'walk_1' : (MATRICES[initialState] ? initialState : 'idle');
    for (const st of neededStates) {
      const layer = document.createElement('div');
      layer.className = 'hf-mascot-svg hf-mascot-layer';
      layer.dataset.state = st;
      layer.style.opacity = st === firstActive ? '1' : '0';
      layer.innerHTML = getMascotSVG(st, size, svgH);
      spriteBox.appendChild(layer);
      layerMap[st] = layer;
    }
    bot.appendChild(spriteBox);

    const shadow = document.createElement('div');
    shadow.className = 'hf-mascot-shadow';
    bot.appendChild(shadow);
    wrap.appendChild(bot);
    hostEl.appendChild(wrap);

    // Optional Laser Guide Beam to target { x, y }
    let laserSvg = null;
    if (cfg.target && typeof cfg.target.x === 'number' && typeof cfg.target.y === 'number') {
      const origin = cfg.from && typeof cfg.from.x === 'number' ? cfg.from : resolvePosCoords(pos);
      const ox = origin.x + (facing === 'left' ? -size * 0.35 : size * 0.35);
      const oy = origin.y + 20;
      const tx = cfg.target.x;
      const ty = cfg.target.y;

      laserSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      laserSvg.setAttribute('class', 'hf-mascot-laser');
      laserSvg.setAttribute('viewBox', '0 0 1080 1920');
      laserSvg.innerHTML = `
        <line class="hf-laser-line" x1="${ox}" y1="${oy}" x2="${tx}" y2="${ty}"
          stroke="#F97316" stroke-width="4" stroke-dasharray="14 10" stroke-linecap="round" />
        <circle class="hf-laser-ring" cx="${tx}" cy="${ty}" r="18" fill="none" stroke="#F97316" stroke-width="3" opacity="0.6" />
        <circle class="hf-laser-dot" cx="${tx}" cy="${ty}" r="9" fill="#0C68E9" />
      `;
      hostEl.appendChild(laserSvg);
    }

    if (tl) {
      const totalDur = Math.max(0.5, Number(dur || 3));

      // Entrance spring
      tl.fromTo(
        bot,
        { scale: 0.72, y: 18, opacity: 1 },
        { scale: 1, y: 0, opacity: 1, duration: Math.min(0.42, totalDur * 0.35), ease: springEase },
        0
      );

      // Horizontal walk travel if walk / from / to
      if (isWalk && !cfg.inline) {
        const fromX = cfg.from && typeof cfg.from.x === 'number' ? cfg.from.x : 0;
        const toX = cfg.to && typeof cfg.to.x === 'number' ? cfg.to.x : (facing === 'left' ? -180 : 180);
        const deltaX = cfg.from && cfg.to ? (toX - fromX) : toX;
        const fromY = cfg.from && typeof cfg.from.y === 'number' ? cfg.from.y : 0;
        const toY = cfg.to && typeof cfg.to.y === 'number' ? cfg.to.y : 0;
        tl.fromTo(
          wrap,
          { x: 0, y: 0 },
          { x: deltaX, y: toY - fromY, duration: totalDur, ease: 'none' },
          0
        );

        // ~8Hz walk_1 <-> walk_2 alternation
        const stepDur = 0.125;
        for (let t = 0; t < totalDur - 0.05; t += stepDur) {
          const isStep1 = Math.floor(t / stepDur) % 2 === 0;
          if (layerMap.walk_1) tl.set(layerMap.walk_1, { opacity: isStep1 ? 1 : 0 }, t);
          if (layerMap.walk_2) tl.set(layerMap.walk_2, { opacity: isStep1 ? 0 : 1 }, t);
        }
      }

      // Dynamic bobbing + shadow scaling
      const bobPeriod = 0.9;
      for (let t = 0.4; t < totalDur - 0.2; t += bobPeriod) {
        const half = Math.min(bobPeriod / 2, (totalDur - t) / 2);
        if (half <= 0.05) break;
        tl.to(bot, { y: -10, duration: half, ease: 'sine.inOut' }, t);
        tl.to(shadow, { scaleX: 0.84, opacity: 0.10, duration: half, ease: 'sine.inOut' }, t);
        tl.to(bot, { y: 0, duration: half, ease: 'sine.inOut' }, t + half);
        tl.to(shadow, { scaleX: 1.04, opacity: 0.22, duration: half, ease: 'sine.inOut' }, t + half);
      }

      // Multi-state transitions via cfg.states: [{ at, state }]
      if (statesList.length > 0) {
        for (const item of statesList) {
          if (!item || typeof item.at !== 'number' || !item.state) continue;
          const targetSt = item.state === 'walk' ? 'walk_1' : item.state;
          if (!layerMap[targetSt]) continue;
          for (const st of Object.keys(layerMap)) {
            tl.set(layerMap[st], { opacity: st === targetSt ? 1 : 0 }, item.at);
          }
          tl.set(glow, { opacity: GLOW_STATES.has(item.state) ? 0.7 : 0 }, item.at);
          if (item.state === 'shock') {
            tl.set(glow, { className: 'hf-mascot-glow is-alert' }, item.at);
          }
        }
      } else if (!isWalk && layerMap.idle && layerMap.idle_blink) {
        // Faster periodic blink every 1.4s
        const startBlink = initialState === 'pop' ? 1.0 : 1.2;
        for (let b = startBlink; b < totalDur - 0.2; b += 1.4) {
          const baseLayer = layerMap[firstActive];
          if (baseLayer) tl.set(baseLayer, { opacity: 0 }, b);
          tl.set(layerMap.idle_blink, { opacity: 1 }, b);
          tl.set(layerMap.idle_blink, { opacity: 0 }, b + 0.14);
          if (baseLayer) tl.set(baseLayer, { opacity: 1 }, b + 0.14);
        }
      }

      // Antenna glow pulse
      if (GLOW_STATES.has(initialState) || statesList.some((s) => GLOW_STATES.has(s.state))) {
        for (let g = 0.2; g < totalDur - 0.2; g += 0.6) {
          tl.to(glow, { scale: 1.25, duration: 0.3, ease: 'sine.inOut' }, g);
          tl.to(glow, { scale: 0.9, duration: 0.3, ease: 'sine.inOut' }, g + 0.3);
        }
      }

      // Laser beam animation
      if (laserSvg) {
        const line = laserSvg.querySelector('.hf-laser-line');
        const ring = laserSvg.querySelector('.hf-laser-ring');
        if (line) {
          tl.fromTo(line, { strokeDashoffset: 0, opacity: 0 }, { strokeDashoffset: -180, opacity: 1, duration: totalDur, ease: 'none' }, 0);
        }
        if (ring) {
          for (let p = 0; p < totalDur - 0.3; p += 0.7) {
            tl.fromTo(ring, { attr: { r: 12 }, opacity: 0.9 }, { attr: { r: 28 }, opacity: 0.15, duration: 0.65, ease: 'power2.out' }, p);
          }
        }
      }

      const bubbleEl = wrap.querySelector('.hf-mascot-bubble');
      if (bubbleEl) {
        tl.fromTo(
          bubbleEl,
          { scale: 0.85, y: 10, opacity: 0 },
          { scale: 1, y: 0, opacity: 1, duration: 0.32, ease: springEase },
          0.18
        );
      }
    }

    return wrap;
  }

  window.IslamBot = {
    PALETTE,
    MATRICES,
    getMascotSVG,
    springOvershoot: springEase
  };

  window.HF = window.HF || { _templates: {}, register(n, fn) { this._templates[n] = fn; } };
  window.HF.spring = springEase;
  window.HF.renderMascot = renderMascot;
})();
