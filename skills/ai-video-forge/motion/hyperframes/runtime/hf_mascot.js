/* HyperFrames IslamBot Mascot Runtime — Ported from motion/mascot_library.js */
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

  // 10-12% overshoot damped spring ease (normalized 0 -> 1)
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
    const state = String(cfg.state || 'idle');
    const scale = Number(cfg.scale || 1);
    const size = Math.round(180 * scale);
    const pos = cfg.pos || 'top-right';
    const bubbleText = cfg.bubble ? String(cfg.bubble) : '';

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
    const baseSvg = document.createElement('div');
    baseSvg.className = 'hf-mascot-svg';
    baseSvg.innerHTML = getMascotSVG(state, size, Math.round(size * (14 / 16)));
    bot.appendChild(baseSvg);

    let blinkSvg = null;
    if (state === 'idle') {
      blinkSvg = document.createElement('div');
      blinkSvg.className = 'hf-mascot-svg hf-mascot-blink';
      blinkSvg.style.opacity = '0';
      blinkSvg.innerHTML = getMascotSVG('idle_blink', size, Math.round(size * (14 / 16)));
      bot.appendChild(blinkSvg);
    }

    const shadow = document.createElement('div');
    shadow.className = 'hf-mascot-shadow';
    bot.appendChild(shadow);
    wrap.appendChild(bot);
    hostEl.appendChild(wrap);

    if (tl) {
      const totalDur = Math.max(0.5, Number(dur || 3));
      tl.fromTo(
        bot,
        { scale: 0.72, y: 18, opacity: 1 },
        { scale: 1, y: 0, opacity: 1, duration: Math.min(0.42, totalDur * 0.35), ease: springEase },
        0
      );

      // Gentle deterministic bobbing
      const bobPeriod = 0.9;
      for (let t = 0.4; t < totalDur - 0.2; t += bobPeriod) {
        const half = Math.min(bobPeriod / 2, (totalDur - t) / 2);
        if (half <= 0.05) break;
        tl.to(bot, { y: -8, duration: half, ease: 'sine.inOut' }, t);
        tl.to(bot, { y: 0, duration: half, ease: 'sine.inOut' }, t + half);
      }

      // Periodic blink every 3.0s for idle state
      if (blinkSvg) {
        for (let b = 2.6; b < totalDur - 0.2; b += 3.0) {
          tl.set(blinkSvg, { opacity: 1 }, b);
          tl.set(blinkSvg, { opacity: 0 }, b + 0.15);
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
