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
      const inWindow =
        entry.index > 0 &&
        entry.prevTx &&
        entry.prevTx !== 'none' &&
        localT >= 0 &&
        localT < TX_DUR;

      const outWindow =
        entry.tx &&
        entry.tx !== 'none' &&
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

  function applyHandoffContracts(tl, txEl, scene) {
    if (!txEl) return;
    const dur = scene.dur;
    const inDur = Math.min(TX_DUR, dur * 0.4);
    const outDur = Math.min(TX_DUR, dur * 0.4);
    const outStart = Math.max(0, dur - outDur);

    if (scene.index > 0 && scene.prevTx && scene.prevTx !== 'none') {
      if (scene.prevTx === 'whip') {
        tl.fromTo(
          txEl,
          { x: -320, scale: 1.06 },
          { x: 0, scale: 1, duration: inDur, ease: 'power3.out' },
          0
        );
      } else if (scene.prevTx === 'zoom') {
        tl.fromTo(
          txEl,
          { scale: 0.86, opacity: 0.65 },
          { scale: 1, opacity: 1, duration: inDur, ease: 'power3.out' },
          0
        );
      } else if (scene.prevTx === 'wipe') {
        tl.fromTo(
          txEl,
          { clipPath: 'inset(0% 100% 0% 0%)' },
          { clipPath: 'inset(0% 0% 0% 0%)', duration: inDur, ease: 'power3.out' },
          0
        );
      }
    }

    if (scene.tx && scene.tx !== 'none') {
      if (scene.tx === 'whip') {
        tl.to(txEl, { x: 320, scale: 1.06, duration: outDur, ease: 'power3.in' }, outStart);
      } else if (scene.tx === 'zoom') {
        tl.to(txEl, { scale: 1.28, opacity: 0.85, duration: outDur, ease: 'power3.in' }, outStart);
      } else if (scene.tx === 'wipe') {
        tl.fromTo(
          txEl,
          { clipPath: 'inset(0% 0% 0% 0%)' },
          { clipPath: 'inset(0% 0% 0% 100%)', duration: outDur, ease: 'power3.in' },
          outStart
        );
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

      applyCameraMotion(sceneTl, camEl, sc.cam, sc.duration);
      applyHandoffContracts(sceneTl, txEl, {
        index: sc.index,
        dur: sc.duration,
        tx: sc.tx,
        prevTx: sc.prevTx
      });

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
