/* HyperFrames Runtime Bridge — Single Clock, Camera Handoff, Captions, Mascot, Selective Motion Blur */
(function () {
  'use strict';

  const TX_DUR = 0.15;
  const existingHF = window.HF || {};

  function defaultSpring(p) {
    if (p <= 0) return 0;
    if (p >= 1) return 1;
    return 1 - Math.exp(-8.5 * p) * Math.cos(14 * p) * (1 - p);
  }

  function chunkCaptionWords(words) {
    if (!Array.isArray(words) || !words.length) return [];
    const chunks = [];
    let cur = [];
    let charLen = 0;

    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      const text = String(w.w || '').trim();
      if (!text) continue;
      const prev = cur.length ? cur[cur.length - 1] : null;
      const gap = prev ? Number(w.s) - Number(prev.e) : 0;

      if (
        cur.length >= 4 ||
        (cur.length >= 3 && charLen + text.length > 26) ||
        (cur.length > 0 && gap > 0.45)
      ) {
        chunks.push({
          start: Number(cur[0].s),
          end: Number(cur[cur.length - 1].e),
          words: cur
        });
        cur = [];
        charLen = 0;
      }

      cur.push({ w: text, s: Number(w.s), e: Number(w.e) });
      charLen += text.length + 1;
    }

    if (cur.length) {
      chunks.push({
        start: Number(cur[0].s),
        end: Number(cur[cur.length - 1].e),
        words: cur
      });
    }
    return chunks;
  }

  const HF = {
    _templates: existingHF._templates || Object.create(null),
    _scenes: new Map(),
    _ordered: [],
    _blurNode: null,
    _captionChunks: [],
    _captionLayer: null,
    _captionBox: null,
    _lastChunkIdx: -2,
    _lastWordIdx: -2,
    spring: existingHF.spring || defaultSpring,
    renderMascot: existingHF.renderMascot || null,
    ready: false,
    error: null,
    meta: null,
    readyPromise: null,

    register(tpl, fn) {
      if (typeof tpl !== 'string' || typeof fn !== 'function') return;
      this._templates[tpl] = fn;
    },

    resolveIcon(ref) {
      if (!ref) return null;
      const map = window.__HF_ICONS__ || {};
      const raw = String(ref).trim();
      if (!raw) return null;
      if (map[raw]) return map[raw];
      const stripped = raw
        .replace(/^icon:/i, '')
        .replace(/\.(svg|png|webp|jpg|jpeg)$/i, '')
        .trim()
        .toLowerCase();
      if (map[stripped]) return map[stripped];
      const slug = stripped.replace(/[^a-z0-9\u0600-\u06ff]+/g, '-').replace(/^-+|-+$/g, '');
      if (map[slug]) return map[slug];
      const compact = stripped.replace(/[^a-z0-9]/g, '');
      for (const [k, v] of Object.entries(map)) {
        if (k.toLowerCase() === stripped || k.toLowerCase().replace(/[^a-z0-9]/g, '') === compact) {
          return v;
        }
      }
      return null;
    },

    renderIcon(ref, opts = {}) {
      const url = this.resolveIcon(ref);
      if (!url) return null;
      const size = Number(opts.size ?? 64);
      const radius = Number(opts.radius ?? 16);
      const pad = Number(opts.pad ?? 10);
      const bg = opts.bg !== undefined ? opts.bg : 'rgba(255,255,255,0.95)';
      const shadow = opts.shadow !== false;

      const badge = document.createElement('span');
      badge.className = 'hf-icon-badge';
      badge.style.width = `${size}px`;
      badge.style.height = `${size}px`;
      badge.style.padding = `${pad}px`;
      badge.style.borderRadius = `${radius}px`;
      badge.style.background = bg;
      if (shadow) {
        badge.style.boxShadow = '0 10px 28px rgba(15, 23, 42, 0.14)';
        badge.style.border = '1.5px solid rgba(15, 23, 42, 0.08)';
      }

      const img = document.createElement('img');
      img.className = 'hf-icon-img';
      img.src = url;
      img.alt = String(opts.label || ref);
      img.decoding = 'async';
      badge.appendChild(img);

      if (opts.label) {
        const tile = document.createElement('span');
        tile.className = 'hf-icon-tile';
        tile.appendChild(badge);
        const lbl = document.createElement('span');
        lbl.className = 'hf-icon-label hf-kinetic-ar';
        lbl.textContent = String(opts.label);
        tile.appendChild(lbl);
        return tile;
      }
      return badge;
    },

    getScene(id) {
      return this._scenes.get(id) || null;
    },

    _applyBlur(entry, localT, draft) {
      const el = entry.el;
      if (draft) {
        if (el.style.filter !== 'none') el.style.filter = 'none';
        el.classList.remove('hf-blur-active');
        return;
      }

      const dur = entry.dur;
      const BLUR_TXS = new Set(['whip', 'zoom', 'wipe', 'push']);
      const inWindow =
        entry.index > 0 &&
        entry.prevTx &&
        BLUR_TXS.has(entry.prevTx) &&
        localT >= 0 &&
        localT < TX_DUR;

      const outWindow =
        entry.tx &&
        BLUR_TXS.has(entry.tx) &&
        localT > Math.max(0, dur - TX_DUR) &&
        localT <= dur;

      if (inWindow || outWindow) {
        const activeTx = inWindow ? entry.prevTx : entry.tx;
        const progress = inWindow
          ? 1 - localT / TX_DUR
          : (localT - (dur - TX_DUR)) / TX_DUR;
        const mag = Math.max(0.5, Math.min(1, progress));
        if (this._blurNode) {
          if (activeTx === 'whip') {
            this._blurNode.setAttribute('stdDeviation', `${(6 * mag).toFixed(2)} 0`);
          } else if (activeTx === 'push') {
            this._blurNode.setAttribute('stdDeviation', `${(4.2 * mag).toFixed(2)} 0`);
          } else if (activeTx === 'zoom') {
            const v = (3.5 * mag).toFixed(2);
            this._blurNode.setAttribute('stdDeviation', `${v} ${v}`);
          } else {
            this._blurNode.setAttribute('stdDeviation', `${(2.5 * mag).toFixed(2)} 0`);
          }
        }
        el.classList.add('hf-blur-active');
        el.style.filter = 'url(#hf-motion-blur)';
      } else {
        el.classList.remove('hf-blur-active');
        el.style.filter = 'none';
      }
    },

    _updateBgPhase(entry, absTime, gridSpeed) {
      if (!entry.bgEl || !entry.bgEl.classList.contains('hf-bg-grid')) return;
      const phase = absTime * gridSpeed;
      entry.bgEl.style.setProperty('--hf-bg-x', `${(phase * 0.5).toFixed(2)}px`);
      entry.bgEl.style.setProperty('--hf-bg-y', `${phase.toFixed(2)}px`);
    },

    _updateCaptions(absTime) {
      const layer = this._captionLayer;
      const box = this._captionBox;
      if (!layer || !box || !this._captionChunks.length) return;

      let chunkIdx = -1;
      for (let i = 0; i < this._captionChunks.length; i++) {
        const c = this._captionChunks[i];
        const nextStart = i + 1 < this._captionChunks.length ? this._captionChunks[i + 1].start : c.end + 0.15;
        const holdEnd = Math.min(c.end + 0.15, nextStart);
        if (absTime >= c.start - 0.03 && absTime <= holdEnd) {
          chunkIdx = i;
          break;
        }
      }

      if (chunkIdx < 0) {
        if (this._lastChunkIdx !== -1) {
          layer.classList.remove('is-visible');
          this._lastChunkIdx = -1;
          this._lastWordIdx = -1;
        }
        return;
      }

      const chunk = this._captionChunks[chunkIdx];
      let wordIdx = 0;
      for (let j = 0; j < chunk.words.length; j++) {
        const w = chunk.words[j];
        if (absTime >= w.s - 0.02) {
          wordIdx = j;
        }
      }

      if (chunkIdx !== this._lastChunkIdx) {
        box.textContent = '';
        for (let j = 0; j < chunk.words.length; j++) {
          const span = document.createElement('span');
          span.className = j === wordIdx ? 'hf-caption-word is-active' : 'hf-caption-word';
          if (/[0-9]/.test(chunk.words[j].w) && !/[\u0600-\u06FF]/.test(chunk.words[j].w)) {
            span.setAttribute('dir', 'ltr');
          }
          span.textContent = chunk.words[j].w;
          box.appendChild(span);
        }
        layer.classList.add('is-visible');
        this._lastChunkIdx = chunkIdx;
        this._lastWordIdx = wordIdx;
      } else if (wordIdx !== this._lastWordIdx) {
        const children = box.children;
        for (let j = 0; j < children.length; j++) {
          children[j].classList.toggle('is-active', j === wordIdx);
        }
        this._lastWordIdx = wordIdx;
      }
    },

    seekScene(id, localT) {
      const entry = this._scenes.get(id);
      if (!entry) return false;
      const cfg = this.meta || {};
      const gridSpeed = Number(cfg.theme?.gridSpeed ?? 48);
      const draft = Boolean(cfg.draft);
      const clamped = Math.max(0, Math.min(entry.dur, localT));

      for (const s of this._ordered) {
        const active = s.id === id;
        s.el.classList.toggle('hf-active', active);
        if (!active) {
          s.el.classList.remove('hf-blur-active');
          s.el.style.filter = 'none';
        }
      }

      const isAlpha = Boolean(entry.isAlpha);
      document.documentElement.classList.toggle('hf-alpha-mode', isAlpha);
      document.body.classList.toggle('hf-alpha-mode', isAlpha);

      const absTime = entry.start + clamped;
      this._updateBgPhase(entry, absTime, gridSpeed);
      if (entry.tl) {
        entry.tl.time(clamped, false);
      }
      this._updateCaptions(absTime);
      this._applyBlur(entry, clamped, draft);
      return true;
    },

    seek(globalT) {
      if (!this._ordered.length) return;
      const cfg = this.meta || {};
      const total = Number(cfg.duration || 0);
      const t = Math.max(0, Math.min(total > 0 ? total : globalT, Number(globalT) || 0));

      let active = this._ordered[this._ordered.length - 1];
      for (const s of this._ordered) {
        if (t >= s.start && t < s.end - 1e-6) {
          active = s;
          break;
        }
      }

      const localT = Math.max(0, Math.min(active.dur, t - active.start));
      this.seekScene(active.id, localT);
    }
  };

  function applyCameraMotion(tl, camEl, cam, dur) {
    if (!camEl || !cam || dur <= 0) return;
    switch (cam) {
      case 'push':
        tl.fromTo(camEl, { scale: 1.0 }, { scale: 1.06, duration: dur, ease: 'none' }, 0);
        break;
      case 'pull':
        tl.fromTo(camEl, { scale: 1.06 }, { scale: 1.0, duration: dur, ease: 'none' }, 0);
        break;
      case 'pan-r':
        tl.fromTo(camEl, { x: -24 }, { x: 24, duration: dur, ease: 'none' }, 0);
        break;
      case 'drift':
        tl.fromTo(
          camEl,
          { x: -10, y: 8, scale: 1.01 },
          { x: 10, y: -8, scale: 1.03, duration: dur, ease: 'none' },
          0
        );
        break;
      default:
        break;
    }
  }

  function ensureTxVeil(el, cls) {
    if (!el) return null;
    const veil = document.createElement('div');
    veil.className = `hf-tx-veil ${cls}`;
    el.appendChild(veil);
    return veil;
  }

  function applyHandoffContracts(tl, txEl, scene, sceneEl) {
    if (!txEl) return;
    const dur = scene.dur;
    const inDur = Math.min(TX_DUR, dur * 0.4);
    const outDur = Math.min(TX_DUR, dur * 0.4);
    const outStart = Math.max(0, dur - outDur);
    const prevTx = scene.prevTx === 'cut' ? 'none' : scene.prevTx;
    const nextTx = scene.tx === 'cut' ? 'none' : scene.tx;

    if (scene.index > 0 && prevTx && prevTx !== 'none') {
      if (prevTx === 'whip') {
        tl.fromTo(txEl, { x: -320, scale: 1.06 }, { x: 0, scale: 1, duration: inDur, ease: 'power3.out' }, 0);
      } else if (prevTx === 'push') {
        tl.fromTo(txEl, { x: -1080 }, { x: 0, duration: inDur, ease: 'power3.out' }, 0);
      } else if (prevTx === 'zoom') {
        tl.fromTo(txEl, { scale: 0.86, opacity: 0.65 }, { scale: 1, opacity: 1, duration: inDur, ease: 'power3.out' }, 0);
      } else if (prevTx === 'wipe') {
        tl.fromTo(
          txEl,
          { clipPath: 'inset(0% 100% 0% 0%)' },
          { clipPath: 'inset(0% 0% 0% 0%)', duration: inDur, ease: 'power3.out' },
          0
        );
      } else if (prevTx === 'crossfade') {
        tl.fromTo(txEl, { opacity: 0 }, { opacity: 1, duration: Math.min(0.22, dur * 0.4), ease: 'power2.out' }, 0);
      } else if (prevTx === 'flash') {
        const veil = ensureTxVeil(sceneEl, 'hf-tx-flash');
        if (veil) tl.fromTo(veil, { opacity: 0.92 }, { opacity: 0, duration: Math.min(0.14, dur * 0.3), ease: 'power2.out' }, 0);
      } else if (prevTx === 'dip') {
        const veil = ensureTxVeil(sceneEl, 'hf-tx-dip');
        if (veil) tl.fromTo(veil, { opacity: 1 }, { opacity: 0, duration: Math.min(0.20, dur * 0.35), ease: 'power2.out' }, 0);
      } else if (prevTx === 'iris') {
        tl.fromTo(
          txEl,
          { clipPath: 'circle(0% at 50% 50%)' },
          { clipPath: 'circle(125% at 50% 50%)', duration: Math.min(0.22, dur * 0.4), ease: 'power3.out' },
          0
        );
      } else if (prevTx === 'glitch') {
        const gDur = Math.min(0.18, dur * 0.35) / 3;
        tl.set(txEl, { x: -24, clipPath: 'inset(12% 0% 58% 0%)' }, 0);
        tl.set(txEl, { x: 20, clipPath: 'inset(48% 0% 18% 0%)' }, gDur);
        tl.set(txEl, { x: -10, clipPath: 'inset(0% 0% 0% 0%)' }, gDur * 2);
        tl.to(txEl, { x: 0, duration: gDur, ease: 'power2.out' }, gDur * 2);
      }
    }

    if (nextTx && nextTx !== 'none') {
      if (nextTx === 'whip') {
        tl.to(txEl, { x: 320, scale: 1.06, duration: outDur, ease: 'power3.in' }, outStart);
      } else if (nextTx === 'push') {
        tl.to(txEl, { x: 1080, duration: outDur, ease: 'power3.in' }, outStart);
      } else if (nextTx === 'zoom') {
        tl.to(txEl, { scale: 1.28, opacity: 0.85, duration: outDur, ease: 'power3.in' }, outStart);
      } else if (nextTx === 'wipe') {
        tl.fromTo(
          txEl,
          { clipPath: 'inset(0% 0% 0% 0%)' },
          { clipPath: 'inset(0% 0% 0% 100%)', duration: outDur, ease: 'power3.in' },
          outStart
        );
      } else if (nextTx === 'crossfade') {
        const cfDur = Math.min(0.22, dur * 0.4);
        tl.to(txEl, { opacity: 0, duration: cfDur, ease: 'power2.in' }, Math.max(0, dur - cfDur));
      } else if (nextTx === 'flash') {
        const flDur = Math.min(0.14, dur * 0.3);
        const veil = ensureTxVeil(sceneEl, 'hf-tx-flash');
        if (veil) tl.fromTo(veil, { opacity: 0 }, { opacity: 0.92, duration: flDur, ease: 'power2.in' }, Math.max(0, dur - flDur));
      } else if (nextTx === 'dip') {
        const dipDur = Math.min(0.20, dur * 0.35);
        const veil = ensureTxVeil(sceneEl, 'hf-tx-dip');
        if (veil) tl.fromTo(veil, { opacity: 0 }, { opacity: 1, duration: dipDur, ease: 'power2.in' }, Math.max(0, dur - dipDur));
      } else if (nextTx === 'iris') {
        const irDur = Math.min(0.22, dur * 0.4);
        tl.fromTo(
          txEl,
          { clipPath: 'circle(125% at 50% 50%)' },
          { clipPath: 'circle(0% at 50% 50%)', duration: irDur, ease: 'power3.in' },
          Math.max(0, dur - irDur)
        );
      } else if (nextTx === 'glitch') {
        const gTotal = Math.min(0.18, dur * 0.35);
        const gStart = Math.max(0, dur - gTotal);
        const gStep = gTotal / 3;
        tl.set(txEl, { x: 18, clipPath: 'inset(18% 0% 45% 0%)' }, gStart);
        tl.set(txEl, { x: -24, clipPath: 'inset(52% 0% 10% 0%)' }, gStart + gStep);
        tl.set(txEl, { x: 12, opacity: 0.85, clipPath: 'inset(0% 0% 0% 0%)' }, gStart + gStep * 2);
      }
    }
  }

  function applySceneFx(tl, el, camEl, fxRaw, dur) {
    if (!fxRaw) return;
    const fxList = Array.isArray(fxRaw) ? fxRaw : [fxRaw];
    if (!fxList.length) return;

    const fxLayer = document.createElement('div');
    fxLayer.className = 'hf-fx-layer';
    el.appendChild(fxLayer);

    for (const item of fxList) {
      const fx = String(item || '').trim();
      if (!fx) continue;

      if (fx === 'shake' && camEl) {
        const steps = [
          { x: -14, y: 10, rotation: -0.9, d: 0.05 },
          { x: 12, y: -9, rotation: 0.8, d: 0.05 },
          { x: -8, y: 6, rotation: -0.5, d: 0.06 },
          { x: 5, y: -4, rotation: 0.3, d: 0.06 },
          { x: 0, y: 0, rotation: 0, d: 0.06 }
        ];
        let t = 0.04;
        for (const s of steps) {
          tl.to(camEl, { x: s.x, y: s.y, rotation: s.rotation, duration: s.d, ease: 'power2.out' }, t);
          t += s.d;
        }
      } else if (fx === 'burst') {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('class', 'hf-fx-burst');
        svg.setAttribute('viewBox', '0 0 1080 1920');
        const cx = 540;
        const cy = 780;
        const count = 12;
        const particles = [];
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count;
          const dist = 160 + (i % 3) * 75;
          const color = i % 2 === 0 ? '#F97316' : '#0C68E9';
          const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
          c.setAttribute('cx', String(cx));
          c.setAttribute('cy', String(cy));
          c.setAttribute('r', String(i % 2 === 0 ? 12 : 9));
          c.setAttribute('fill', color);
          svg.appendChild(c);
          particles.push({ el: c, dx: Math.cos(angle) * dist, dy: Math.sin(angle) * dist });
        }
        fxLayer.appendChild(svg);
        for (const p of particles) {
          tl.fromTo(
            p.el,
            { x: 0, y: 0, scale: 0.4, opacity: 1 },
            { x: p.dx, y: p.dy, scale: 1.15, opacity: 0, duration: Math.min(0.55, dur * 0.6), ease: 'power3.out' },
            0.08
          );
        }
      } else if (fx.startsWith('stamp:')) {
        const label = fx.slice(6).trim();
        if (!label) continue;
        const stamp = document.createElement('div');
        stamp.className = 'hf-fx-stamp hf-kinetic-ar';
        stamp.setAttribute('dir', 'rtl');
        stamp.textContent = label;
        fxLayer.appendChild(stamp);
        tl.fromTo(
          stamp,
          { scale: 2.3, opacity: 0, rotation: -16 },
          { scale: 1, opacity: 1, rotation: -8, duration: 0.36, ease: HF.spring },
          0.18
        );
      } else if (fx === 'arrow') {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('class', 'hf-fx-arrow');
        svg.setAttribute('viewBox', '0 0 1080 1920');
        svg.innerHTML = `
          <path class="hf-arrow-path" d="M 820 420 Q 680 340 540 520" fill="none" stroke="#F97316" stroke-width="8" stroke-linecap="round" stroke-dasharray="420" stroke-dashoffset="420" />
          <polygon class="hf-arrow-head" points="540,520 568,492 522,482" fill="#F97316" opacity="0" />
        `;
        fxLayer.appendChild(svg);
        const pathEl = svg.querySelector('.hf-arrow-path');
        const headEl = svg.querySelector('.hf-arrow-head');
        tl.to(pathEl, { strokeDashoffset: 0, duration: 0.45, ease: 'power2.out' }, 0.22);
        tl.fromTo(headEl, { scale: 0.5, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.2, ease: HF.spring }, 0.55);
      }
    }
  }

  async function boot() {
    const cfg = window.__HF_CONFIG__;
    if (!cfg) {
      HF.error = 'Missing window.__HF_CONFIG__';
      return;
    }
    HF.meta = cfg;
    HF._blurNode = document.getElementById('hf-blur-fe');

    const params = new URLSearchParams(window.location.search);
    if (params.get('safe') === '1') {
      document.body.classList.add('hf-show-safe');
    }
    const scaleParam = params.get('scale');
    const scale = scaleParam ? Number(scaleParam) : Number(cfg.scale || 1);
    document.documentElement.style.setProperty('--hf-scale', String(scale));

    const activeVariant = params.get('variant') || cfg.variant || null;

    if (cfg.theme) {
      const rootStyle = document.documentElement.style;
      if (cfg.theme.primary) rootStyle.setProperty('--hf-primary', cfg.theme.primary);
      if (cfg.theme.accent) rootStyle.setProperty('--hf-accent', cfg.theme.accent);
      if (cfg.theme.bg) rootStyle.setProperty('--hf-bg', cfg.theme.bg);
      if (cfg.theme.text) rootStyle.setProperty('--hf-text', cfg.theme.text);
    }

    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }

    const gsap = window.gsap;
    if (!gsap) {
      HF.error = 'GSAP not loaded';
      return;
    }

    // Initialize Smart Captions overlay if enabled
    const stageEl = document.getElementById('hf-stage');
    const wordsList = Array.isArray(cfg.words) ? cfg.words : [];
    const captionsOn = cfg.captions !== false && wordsList.length > 0 && params.get('captions') !== '0';
    if (captionsOn && stageEl) {
      HF._captionChunks = chunkCaptionWords(wordsList);
      let capLayer = document.getElementById('hf-captions');
      if (!capLayer) {
        capLayer = document.createElement('div');
        capLayer.id = 'hf-captions';
        capLayer.className = 'hf-captions-layer';
        capLayer.setAttribute('dir', 'rtl');
        const capBox = document.createElement('div');
        capBox.className = 'hf-caption-box';
        capLayer.appendChild(capBox);
        stageEl.appendChild(capLayer);
      }
      HF._captionLayer = capLayer;
      HF._captionBox = capLayer.querySelector('.hf-caption-box');
    }

    window.__timelines = window.__timelines || {};
    const masterTl = gsap.timeline({ paused: true });

    for (const sc of cfg.scenes) {
      if (sc.tpl === 'slot-3d') continue;
      const el = document.querySelector(`.hf-scene[data-scene-id="${sc.id}"]`);
      if (!el) continue;

      const bgEl = el.querySelector('.hf-bg-layer');
      const txEl = el.querySelector('.hf-tx-layer');
      const camEl = el.querySelector('.hf-cam-layer');
      const tplRoot = el.querySelector('.hf-tpl') || camEl || el;

      const sceneData =
        activeVariant && sc.variants && sc.variants[activeVariant]
          ? sc.variants[activeVariant].data
          : sc.data || {};

      const sceneTl = gsap.timeline({ paused: true });
      const timing = {
        start: sc.start,
        dur: sc.duration,
        fps: cfg.fps,
        words: sc.words || []
      };
      const ctx = {
        draft: Boolean(cfg.draft),
        isAlpha: Boolean(sc.isAlpha),
        captions: captionsOn,
        variant: activeVariant,
        theme: cfg.theme || {},
        brand: cfg.brand || 'islam.aisystem',
        sceneId: sc.id,
        index: sc.index,
        mascot: sc.mascot || null,
        width: 1080,
        height: 1920
      };

      const builder = HF._templates[sc.tpl] || HF._templates[sc.id];
      if (typeof builder === 'function') {
        builder(tplRoot, sceneData, timing, sceneTl, ctx);
      }

      if (sc.mascot && sc.tpl !== 'mascot_callout' && typeof HF.renderMascot === 'function') {
        HF.renderMascot(camEl || el, sc.mascot, sceneTl, sc.duration);
      }

      // Auto-mount scene-level icon / icons badges if provided
      const sceneIcons = [];
      if (sc.icon) sceneIcons.push(sc.icon);
      if (Array.isArray(sc.icons)) sceneIcons.push(...sc.icons);
      if (sceneIcons.length) {
        const wrap = document.createElement('div');
        wrap.className = 'hf-scene-icon-wrap';
        for (const ref of sceneIcons) {
          const badge = HF.renderIcon(ref, { size: 78, radius: 20, pad: 12 });
          if (badge) wrap.appendChild(badge);
        }
        if (wrap.children.length) {
          (camEl || el).appendChild(wrap);
          sceneTl.fromTo(
            wrap.children,
            { scale: 0.55, opacity: 0, y: -14 },
            { scale: 1, opacity: 1, y: 0, duration: 0.36, stagger: 0.08, ease: HF.spring },
            0.08
          );
        }
      }

      applyCameraMotion(sceneTl, camEl, sc.cam, sc.duration);
      applySceneFx(sceneTl, el, camEl, sc.fx, sc.duration);
      applyHandoffContracts(sceneTl, txEl, {
        index: sc.index,
        dur: sc.duration,
        tx: sc.tx,
        prevTx: sc.prevTx
      }, el);

      if (sceneTl.duration() < sc.duration) {
        sceneTl.to({}, { duration: Math.max(0.001, sc.duration - sceneTl.duration()) });
      }

      window.__timelines[sc.id] = sceneTl;
      masterTl.add(sceneTl.paused(false), sc.start);

      const entry = {
        id: sc.id,
        index: sc.index,
        start: sc.start,
        dur: sc.duration,
        end: sc.end,
        tx: sc.tx || 'none',
        prevTx: sc.prevTx || 'none',
        isAlpha: Boolean(sc.isAlpha),
        el,
        bgEl,
        tl: sceneTl
      };
      HF._scenes.set(sc.id, entry);
      HF._ordered.push(entry);
    }

    // Await all rendered icon images decode so no logo renders blank
    const iconImgs = Array.from(document.querySelectorAll('img.hf-icon-img'));
    if (iconImgs.length) {
      await Promise.all(
        iconImgs.map((img) => {
          if (img.complete && img.naturalWidth > 0) {
            return typeof img.decode === 'function' ? img.decode().catch(() => {}) : Promise.resolve();
          }
          return new Promise((res) => {
            img.addEventListener('load', () => {
              if (typeof img.decode === 'function') img.decode().catch(() => {}).finally(res);
              else res();
            }, { once: true });
            img.addEventListener('error', res, { once: true });
          });
        })
      );
    }

    masterTl.pause(0);
    window.__timelines.main = masterTl;

    const sceneParam = params.get('scene');
    const tParam = params.get('t');
    if (sceneParam && HF._scenes.has(sceneParam)) {
      HF.seekScene(sceneParam, tParam ? Number(tParam) : 0);
    } else {
      HF.seek(tParam ? Number(tParam) : 0);
    }

    HF.ready = true;
    window.__hfReady = true;
  }

  window.HF = HF;
  window.__timelines = window.__timelines || {};

  HF.readyPromise = new Promise((resolve) => {
    const start = () => {
      boot()
        .catch((err) => {
          HF.error = String(err && err.stack ? err.stack : err);
        })
        .finally(() => resolve(HF));
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', start, { once: true });
    } else {
      start();
    }
  });
})();
