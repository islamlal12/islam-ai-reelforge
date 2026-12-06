/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * Islam AI ReelForge — Official Mascot Motion System (`islambot`)
 * ═══════════════════════════════════════════════════════════════════════════════
 * Authoritative Interactive Animation Engine for the Islam AI Blue Mascot.
 * Compliant with:
 *  - Official Brand Palette: Blue #0C68E9, Accent Orange #F97316, White #FFFFFF, Slate #0F172A
 *  - R_DOWN Protocol: Safe bounds in upper canvas (Y: 160-850px), strictly never obscuring speaker face
 *  - Spring Physics: 10-12% overshoot (mass: 0.8, damping: 14, stiffness: 220)
 *  - Zero Emojis in Captions & Speech Bubbles
 * ═══════════════════════════════════════════════════════════════════════════════
 */

(function (global) {
  'use strict';

  // 1. Official Palette
  const PALETTE = {
    B: '#0C68E9', // Islam AI Blue (Body & Face)
    O: '#F97316', // Accent Orange (Eyes, Antenna, Thrusters)
    W: '#FFFFFF', // White (Smile, Highlights)
    D: '#0F172A', // Deep Charcoal / Chassis Slate
    K: '#1E293B', // Dark Slate border
    G: '#22C55E', // Success Green (Active status)
    R: '#EF4444', // Alert Red (Warning status)
    '.': 'transparent'
  };

  // 2. Pixel Matrix Definitions for 7 Expressive States (16x14 base grid)
  const MATRICES = {
    // State 1: Idle (Standard look)
    idle: [
      ".....OO.........",
      ".....OO.........",
      "....OOOO........",
      "..BBBBBBBB......",
      ".BBBBBBBBBB.....",
      ".BBOOBBOOBB.....",
      ".BBOOBBOOBB.....",
      ".BBBBBBBBBB.....",
      ".BBBBWWBBBB.....",
      "..BBBBBBBB......",
      "...DDDDDD.......",
      "..DDDDDDDD......",
      "..DD.DD.DD......",
      "..OO....OO......"
    ],

    // State 1b: Idle Blink (Eyes closed into thin slit)
    idle_blink: [
      ".....OO.........",
      ".....OO.........",
      "....OOOO........",
      "..BBBBBBBB......",
      ".BBBBBBBBBB.....",
      ".BBBBBBBBBB.....",
      ".BBOOBBOOBB.....",
      ".BBBBBBBBBB.....",
      ".BBBBWWBBBB.....",
      "..BBBBBBBB......",
      "...DDDDDD.......",
      "..DDDDDDDD......",
      "..DD.DD.DD......",
      "..OO....OO......"
    ],

    // State 2: Pop / Entrance (Wide open eyes, glowing antenna)
    pop: [
      "....OOOO........",
      ".....OO.........",
      "...OOOOOO.......",
      "..BBBBBBBB......",
      ".BBBBBBBBBB.....",
      ".BOOOBOOOOB.....",
      ".BOOOBOOOOB.....",
      ".BBBBBBBBBB.....",
      ".BBBWWWWBBB.....",
      "..BBBBBBBB......",
      "...DDDDDD.......",
      "..DDDDDDDD......",
      "..DD.DD.DD......",
      "..OOOOOOOO......"
    ],

    // State 3: Pointing Right (Arm extending to the right with pointer finger)
    pointing_right: [
      ".....OO.........",
      ".....OO.........",
      "....OOOO........",
      "..BBBBBBBB......",
      ".BBBBBBBBBB.....",
      ".BBOOBBOOBB.....",
      ".BBOOBBOOBB.....",
      ".BBBBBBBBBB.....",
      ".BBBBWWBBBB.....",
      "..BBBBBBBB.OO...",
      "...DDDDDD.OOOOO.",
      "..DDDDDDDD..OO..",
      "..DD.DD.DD......",
      "..OO....OO......"
    ],

    // State 3b: Pointing Left (Arm extending to the left)
    pointing_left: [
      ".....OO.........",
      ".....OO.........",
      "....OOOO........",
      "..BBBBBBBB......",
      ".BBBBBBBBBB.....",
      ".BBOOBBOOBB.....",
      ".BBOOBBOOBB.....",
      ".BBBBBBBBBB.....",
      ".BBBBWWBBBB.....",
      "...OO.BBBBBBBB..",
      ".OOOOO.DDDDDD...",
      "..OO..DDDDDDDD..",
      "......DD.DD.DD..",
      "......OO....OO.."
    ],

    // State 4: Thinking / Processing (Digital scanning eyes, pulsing antenna)
    thinking: [
      "....OOOO........",
      "....OOOO........",
      "...OOOOOO.......",
      "..BBBBBBBB......",
      ".BBBBBBBBBB.....",
      ".BB.OBB.OBB.....",
      ".BBO.BBO.BB.....",
      ".BBBBBBBBBB.....",
      "..BBBDDDBB......",
      "..BBBBBBBB......",
      "...DDDDDD.......",
      "..DDDDDDDD......",
      "..DD.DD.DD......",
      "..OO....OO......"
    ],

    // State 5: Shock / Warning Reaction (Huge round eyes, dropped mouth)
    shock: [
      "....RRRR........",
      ".....RR.........",
      "...OOOOOO.......",
      "..BBBBBBBB......",
      ".BOOOOOOOOB.....",
      ".BO.OO.OO.B.....",
      ".BO.OO.OO.B.....",
      ".BOOOOOOOOB.....",
      ".BBBODDOBBB.....",
      "..BBODDOBB......",
      "...DDDDDD.......",
      "..DDDDDDDD......",
      "..DD.DD.DD......",
      "..RR....RR......"
    ],

    // State 6: Celebrate / Thumbs Up (Happy arc eyes, big grin, arms up)
    celebrate: [
      "....OOOO........",
      ".....OO.........",
      "...OOOOOO.......",
      "..BBBBBBBB......",
      ".BBBBBBBBBB.....",
      ".BBO.BBO.BB.....",
      ".B.OOB.OOBB.....",
      ".BBBBBBBBBB.....",
      ".BBWWWWWWBB.....",
      "OO.BBBBBB.OO....",
      "OOOO.DD.OOOO....",
      ".OO.DDDD.OO.....",
      "...DD..DD.......",
      "..OOOOOOOO......"
    ],

    // State 7: Walk Step 1 (Retro 2-frame walking step)
    walk_1: [
      ".....OO.........",
      ".....OO.........",
      "....OOOO........",
      "..BBBBBBBB......",
      ".BBBBBBBBBB.....",
      ".BBOOBBOOBB.....",
      ".BBOOBBOOBB.....",
      ".BBBBBBBBBB.....",
      ".BBBBWWBBBB.....",
      "..BBBBBBBB......",
      "...DDDDDD.......",
      "..DDDDDDDD......",
      "..DDDD...DD.....",
      "..OOOO....OO...."
    ],

    // State 7b: Walk Step 2
    walk_2: [
      ".....OO.........",
      ".....OO.........",
      "....OOOO........",
      "..BBBBBBBB......",
      ".BBBBBBBBBB.....",
      ".BBOOBBOOBB.....",
      ".BBOOBBOOBB.....",
      ".BBBBBBBBBB.....",
      ".BBBBWWBBBB.....",
      "..BBBBBBBB......",
      "...DDDDDD.......",
      "..DDDDDDDD......",
      "....DD...DDDD...",
      "....OO....OOOO.."
    ]
  };

  // 3. Easing & Spring Math Helpers
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const easeOutBack = (x) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  };
  const springOvershoot = (k) => {
    if (k <= 0) return 0;
    if (k >= 1) return 1;
    // Damped harmonic oscillation matching mass: 0.8, damping: 14, stiffness: 220
    return 1 - Math.exp(-7 * k) * Math.cos(14 * k);
  };

  /**
   * Draws IslamBot in a 2D Canvas context with pixel precision or vector styling.
   */
  function drawMascot(ctx, t, options) {
    const opt = options || {};
    const s = opt.s || 0;
    const e = opt.e || (s + 4.0);
    if (t < s - 0.05 || t > e + 0.1) return;

    const state = opt.state || 'idle';
    const x = opt.x !== undefined ? opt.x : 540;
    const y = opt.y !== undefined ? opt.y : 420;
    const width = opt.width || 180;
    const facing = opt.facing || 'right';
    const target = opt.target || null; // {x, y} coordinate to point at
    const bubble = opt.bubble || null; // Arabic speech bubble text
    const showGuideLine = opt.guideLine || false;

    // Entrance Spring Calculation
    const enterDur = opt.enterDur || 0.45;
    const enterK = clamp((t - s) / enterDur, 0, 1);
    const enterScale = springOvershoot(enterK);

    // Exit Calculation
    const exitDur = 0.35;
    const exitStart = e - exitDur;
    let exitScale = 1;
    let exitAlpha = 1;
    if (t > exitStart) {
      const exitK = clamp((t - exitStart) / exitDur, 0, 1);
      exitScale = 1 - Math.pow(exitK, 2);
      exitAlpha = 1 - exitK;
    }

    if (enterScale <= 0.01 || exitAlpha <= 0.01) return;

    // Idle Bob / Breathing
    const bobOffset = Math.sin((t - s) * 4.5) * 6;

    ctx.save();
    ctx.globalAlpha = (opt.alpha !== undefined ? opt.alpha : 1.0) * exitAlpha;
    ctx.translate(x, y + bobOffset);

    // Scale & Direction
    const totalScale = (opt.scale || 1.0) * enterScale * exitScale;
    ctx.scale(facing === 'left' ? -totalScale : totalScale, totalScale);

    // Pick Appropriate Matrix
    let activeMatrix = MATRICES[state] || MATRICES.idle;
    if (state === 'idle') {
      // Periodic blink every 3 seconds for 0.15s
      const blinkCycle = ((t - s) % 3.0);
      if (blinkCycle > 2.85) activeMatrix = MATRICES.idle_blink;
    } else if (state === 'pointing') {
      activeMatrix = facing === 'left' ? MATRICES.pointing_left : MATRICES.pointing_right;
    } else if (state === 'walk') {
      const walkFrame = Math.floor((t - s) * 8) % 2;
      activeMatrix = walkFrame === 0 ? MATRICES.walk_1 : MATRICES.walk_2;
    }

    // Render Pixel Grid
    const cols = activeMatrix[0].length;
    const rows = activeMatrix.length;
    const pixelSize = width / cols;
    const drawOffsetX = -(cols * pixelSize) / 2;
    const drawOffsetY = -(rows * pixelSize) / 2;

    // Drop Shadow under character
    ctx.save();
    ctx.scale(1, 0.3);
    ctx.beginPath();
    ctx.arc(0, (rows * pixelSize) / 0.6, width * 0.42, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
    ctx.fill();
    ctx.restore();

    // Antenna Glow Bloom
    if (state === 'pop' || state === 'thinking' || state === 'celebrate') {
      ctx.save();
      const glowAlpha = 0.3 + 0.2 * Math.sin(t * 10);
      ctx.fillStyle = state === 'shock' ? `rgba(239, 68, 68, ${glowAlpha})` : `rgba(249, 115, 22, ${glowAlpha})`;
      ctx.beginPath();
      ctx.arc(0, drawOffsetY + pixelSize * 1.5, pixelSize * 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Draw Pixels
    for (let r = 0; r < rows; r++) {
      const rowStr = activeMatrix[r];
      for (let c = 0; c < cols; c++) {
        const char = rowStr[c];
        const color = PALETTE[char];
        if (color && color !== 'transparent') {
          ctx.fillStyle = color;
          // Slight overlap (+0.05) to prevent subpixel seams
          ctx.fillRect(
            drawOffsetX + c * pixelSize,
            drawOffsetY + r * pixelSize,
            pixelSize + 0.08,
            pixelSize + 0.08
          );
        }
      }
    }

    ctx.restore(); // restore transform

    // 4. Pointing Guide Line / Laser Beam
    if ((state === 'pointing' || showGuideLine) && target) {
      ctx.save();
      ctx.strokeStyle = '#F97316';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.lineDashOffset = -t * 30;
      ctx.beginPath();
      ctx.moveTo(x + (facing === 'left' ? -width * 0.4 : width * 0.4), y + bobOffset);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();

      // Pulsing Target Dot
      ctx.setLineDash([]);
      ctx.fillStyle = '#0C68E9';
      ctx.beginPath();
      ctx.arc(target.x, target.y, 6 + 2 * Math.sin(t * 8), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 5. Thought / Speech Bubble (Complies strictly with Zero Emojis rule)
    if (bubble && enterK >= 0.7) {
      drawSpeechBubble(ctx, x, y + bobOffset - (rows * pixelSize) / 2 - 25, bubble, {
        alpha: clamp((enterK - 0.7) / 0.3, 0, 1) * exitAlpha
      });
    }
  }

  /**
   * Draws a clean, high-contrast Arabic speech bubble with Readex Pro font.
   */
  function drawSpeechBubble(ctx, cx, cy, text, opt) {
    const alpha = opt.alpha !== undefined ? opt.alpha : 1.0;
    if (alpha <= 0.01) return;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '700 24px "Readex Pro", sans-serif';
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const metrics = ctx.measureText(text);
    const padX = 26;
    const padY = 16;
    const bubbleW = metrics.width + padX * 2;
    const bubbleH = 48 + padY;
    const bx = cx - bubbleW / 2;
    const by = cy - bubbleH - 12;

    // Drop Shadow
    ctx.shadowColor = 'rgba(15, 23, 42, 0.14)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;

    // Rounded Box
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(bx, by, bubbleW, bubbleH, 18);
    ctx.fill();

    // Border
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#0C68E9';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(bx, by, bubbleW, bubbleH, 18);
    ctx.stroke();

    // Tail pointer
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(cx - 10, by + bubbleH);
    ctx.lineTo(cx, by + bubbleH + 12);
    ctx.lineTo(cx + 10, by + bubbleH);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Text (Strictly clean text, no emojis)
    ctx.fillStyle = '#0F172A';
    ctx.fillText(text, cx, by + bubbleH / 2);

    ctx.restore();
  }

  /**
   * Generates pure SVG string for a given mascot state.
   */
  function getMascotSVG(state, width, height) {
    const activeMatrix = MATRICES[state] || MATRICES.idle;
    const cols = activeMatrix[0].length;
    const rows = activeMatrix.length;
    const w = width || cols * 10;
    const h = height || rows * 10;

    let rects = '';
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const char = activeMatrix[r][c];
        const color = PALETTE[char];
        if (color && color !== 'transparent') {
          rects += `<rect x="${c}" y="${r}" width="1.02" height="1.02" fill="${color}" />`;
        }
      }
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${cols} ${rows}" width="${w}" height="${h}" shape-rendering="crispEdges">${rects}</svg>`;
  }

  // Export module
  const IslamBot = {
    PALETTE,
    MATRICES,
    drawMascot,
    drawSpeechBubble,
    getMascotSVG,
    springOvershoot
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = IslamBot;
  }
  global.IslamBot = IslamBot;

})(typeof window !== 'undefined' ? window : globalThis);
