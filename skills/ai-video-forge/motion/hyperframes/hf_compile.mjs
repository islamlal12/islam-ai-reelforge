#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const HYPERFRAMES_DIR = __dirname;
export const MOTION_DIR = path.resolve(__dirname, '..');
export const SKILL_DIR = path.resolve(__dirname, '../..');
export const TEMPLATES_DIR = path.join(HYPERFRAMES_DIR, 'templates');
export const RUNTIME_DIR = path.join(HYPERFRAMES_DIR, 'runtime');
export const FONTS_DIR = path.join(MOTION_DIR, 'fonts');
export const SKILL_ASSETS_DIR = path.join(SKILL_DIR, 'assets');
export const GSAP_DIST_DIR = path.join(HYPERFRAMES_DIR, 'node_modules', 'gsap', 'dist');
export const ICON_FETCHER_PATH = path.join(SKILL_DIR, 'scripts', '47_icon_fetcher.py');
export const GLOBAL_ICON_CACHE = path.join(os.homedir(), '.video-ad-editor', 'icons');

const DEFAULT_THEME = {
  primary: '#0C68E9',
  accent: '#F97316',
  bg: '#F8FAFC',
  text: '#0F172A',
  gridSpeed: 48
};

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg'
};

export function resolveFps(scenesJson, draft = false) {
  if (draft) return 30;
  if (typeof scenesJson.fps === 'number' && scenesJson.fps > 0) {
    return scenesJson.fps;
  }
  const scenes = Array.isArray(scenesJson.scenes) ? scenesJson.scenes : [];
  const needs30 = scenes.some((sc) => {
    const bg = String(sc.bg || '');
    return bg.startsWith('broll:') || sc.tpl === 'ui_device' || sc.tpl === 'custom';
  });
  return needs30 ? 30 : 60;
}

export function computeChunkHash(payload) {
  return crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

function extractAllWords(timeline) {
  if (!timeline) return [];
  if (Array.isArray(timeline.words)) {
    return timeline.words.map((w) => ({
      w: String(w.w ?? w.word ?? ''),
      s: Number(w.s ?? w.start ?? 0),
      e: Number(w.e ?? w.end ?? 0)
    }));
  }
  if (Array.isArray(timeline.vo)) {
    const out = [];
    for (const line of timeline.vo) {
      if (!Array.isArray(line.words)) continue;
      for (const w of line.words) {
        out.push({
          w: String(w.w ?? w.word ?? ''),
          s: Number(w.s ?? w.start ?? 0),
          e: Number(w.e ?? w.end ?? 0)
        });
      }
    }
    return out;
  }
  return [];
}

function parseTemplateHtml(rawHtml) {
  const styles = [];
  const scripts = [];
  let body = rawHtml;

  body = body.replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gi, (_, css) => {
    if (css.trim()) styles.push(css.trim());
    return '';
  });

  body = body.replace(/<script\b[^>]*>([\s\S]*?)<\/script>/gi, (_, js) => {
    if (js.trim()) scripts.push(js.trim());
    return '';
  });

  return {
    markup: body.trim(),
    styles,
    scripts
  };
}

function resolveSceneTiming(scenes, timeline, fps) {
  const allWords = extractAllWords(timeline);
  const tlSceneMap = new Map();
  if (Array.isArray(timeline?.scenes)) {
    for (const s of timeline.scenes) {
      if (s && s.id) tlSceneMap.set(s.id, s);
    }
  }

  // First pass: raw start/end in seconds
  const raw = [];
  let cursor = 0;
  for (let i = 0; i < scenes.length; i++) {
    const sc = scenes[i];
    let s = cursor;
    let e = cursor + 3.0;

    if (typeof sc.start === 'number' && typeof sc.duration === 'number') {
      s = sc.start;
      e = sc.start + sc.duration;
    } else if (Array.isArray(sc.words) && sc.words.length === 2 && allWords.length > 0) {
      const i0 = Math.max(0, Math.min(allWords.length - 1, Number(sc.words[0])));
      const i1 = Math.max(i0, Math.min(allWords.length - 1, Number(sc.words[1])));
      s = i === 0 ? 0 : allWords[i0].s;
      e = Math.max(s + 0.5, allWords[i1].e);
    } else if (tlSceneMap.has(sc.id)) {
      const ts = tlSceneMap.get(sc.id);
      s = Number(ts.start ?? cursor);
      e = Number(ts.end ?? s + Number(ts.duration ?? 3.0));
    } else if (typeof sc.duration === 'number') {
      s = cursor;
      e = cursor + sc.duration;
    }

    raw.push({ s, e });
    cursor = e;
  }

  // Determine authoritative total duration from timeline.json if available
  const tlDur = Number(timeline?.duration || 0);
  const rawEnd = raw.length ? raw[raw.length - 1].e : 0;
  const targetDur = tlDur > 0 ? tlDur : rawEnd;
  const totalFrames = Math.max(1, Math.round(targetDur * fps));

  // Second pass: quantize to 1/fps with contiguous frame boundaries (zero drift)
  const quantized = [];
  let prevEndFrame = 0;
  for (let i = 0; i < scenes.length; i++) {
    const startFrame = i === 0 ? 0 : prevEndFrame;
    let endFrame;
    if (i === scenes.length - 1) {
      endFrame = Math.max(startFrame + 1, totalFrames);
    } else {
      const nextRawStart = raw[i + 1].s;
      const midBoundary = Math.max(raw[i].e, nextRawStart);
      endFrame = Math.max(startFrame + 1, Math.round(midBoundary * fps));
      const remainingScenes = scenes.length - 1 - i;
      if (endFrame > totalFrames - remainingScenes) {
        endFrame = Math.max(startFrame + 1, totalFrames - remainingScenes);
      }
    }

    const durationFrames = Math.max(1, endFrame - startFrame);
    const start = Number((startFrame / fps).toFixed(6));
    const end = Number((endFrame / fps).toFixed(6));
    const duration = Number((durationFrames / fps).toFixed(6));

    // Extract words belonging to this scene
    const sc = scenes[i];
    let sceneWords = [];
    if (Array.isArray(sc.words) && sc.words.length === 2 && allWords.length > 0) {
      const i0 = Math.max(0, Math.min(allWords.length - 1, Number(sc.words[0])));
      const i1 = Math.max(i0, Math.min(allWords.length - 1, Number(sc.words[1])));
      sceneWords = allWords.slice(i0, i1 + 1).map((w) => ({
        w: w.w,
        s: w.s,
        e: w.e,
        relS: Number(Math.max(0, w.s - start).toFixed(4)),
        relE: Number(Math.max(0, w.e - start).toFixed(4))
      }));
    } else if (allWords.length > 0) {
      sceneWords = allWords
        .filter((w) => w.s >= start - 0.05 && w.s < end)
        .map((w) => ({
          w: w.w,
          s: w.s,
          e: w.e,
          relS: Number(Math.max(0, w.s - start).toFixed(4)),
          relE: Number(Math.max(0, w.e - start).toFixed(4))
        }));
    }

    quantized.push({
      startFrame,
      endFrame,
      durationFrames,
      start,
      end,
      duration,
      words: sceneWords
    });
    prevEndFrame = endFrame;
  }

  return {
    totalFrames: prevEndFrame,
    totalDuration: Number((prevEndFrame / fps).toFixed(6)),
    quantized
  };
}

function normalizeIconSlug(raw) {
  const s = String(raw || '')
    .replace(/^icon:/i, '')
    .replace(/\.(svg|png|webp|jpg|jpeg)$/i, '')
    .trim()
    .toLowerCase();
  const alias = {
    mac: 'apple',
    macos: 'apple',
    osx: 'apple',
    win: 'windows',
    gh: 'github',
    yt: 'youtube',
    ig: 'instagram',
    js: 'javascript',
    ts: 'typescript',
    py: 'python',
    hf: 'huggingface',
    chatgpt: 'openai',
    gpt: 'openai'
  };
  const slug = s.replace(/[^a-z0-9\u0600-\u06ff]+/g, '-').replace(/^-+|-+$/g, '');
  return alias[slug] || alias[s] || slug;
}

function collectSceneIconRefs(sc) {
  const refs = [];
  const pushRef = (val) => {
    if (!val) return;
    if (typeof val === 'string') {
      const t = val.trim();
      if (t) refs.push(t);
    } else if (typeof val === 'object' && val.icon) {
      const t = String(val.icon).trim();
      if (t) refs.push(t);
    }
  };
  pushRef(sc.icon);
  if (Array.isArray(sc.icons)) sc.icons.forEach(pushRef);
  const d = sc.data || {};
  pushRef(d.icon);
  pushRef(d.appIcon);
  pushRef(d.badIcon);
  pushRef(d.goodIcon);
  if (Array.isArray(d.icons)) d.icons.forEach(pushRef);
  if (Array.isArray(d.platforms)) d.platforms.forEach(pushRef);
  const pushObjIcon = (val) => {
    if (val && typeof val === 'object' && val.icon) pushRef(val.icon);
  };
  if (Array.isArray(d.nodes)) d.nodes.forEach(pushObjIcon);
  if (Array.isArray(d.items)) d.items.forEach(pushObjIcon);
  return [...new Set(refs)];
}

function findLocalIconFile(absProj, rawRef) {
  const projIconsDir = path.join(absProj, 'icons');
  const slug = normalizeIconSlug(rawRef);
  const rawBase = String(rawRef || '').replace(/^icon:/i, '').replace(/\.(svg|png)$/i, '').trim();
  const candidates = [...new Set([slug, rawBase, rawBase.toLowerCase()].filter(Boolean))];

  for (const dir of [projIconsDir, GLOBAL_ICON_CACHE]) {
    if (!fs.existsSync(dir)) continue;
    for (const c of candidates) {
      const svgPath = path.join(dir, `${c}.svg`);
      if (fs.existsSync(svgPath) && fs.statSync(svgPath).size > 20) {
        return { slug: c, ext: '.svg', filePath: svgPath, fromGlobal: dir === GLOBAL_ICON_CACHE };
      }
      const pngPath = path.join(dir, `${c}.png`);
      if (fs.existsSync(pngPath) && fs.statSync(pngPath).size > 50) {
        return { slug: c, ext: '.png', filePath: pngPath, fromGlobal: dir === GLOBAL_ICON_CACHE };
      }
    }
    const manifestFile = path.join(dir, 'manifest.json');
    if (fs.existsSync(manifestFile)) {
      try {
        const mf = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
        const entry = mf[rawRef] || mf[slug] || mf[rawBase];
        const entrySlug = entry && (entry.slug || entry);
        if (typeof entrySlug === 'string') {
          for (const ext of ['.svg', '.png']) {
            const p = path.join(dir, `${entrySlug}${ext}`);
            if (fs.existsSync(p) && fs.statSync(p).size > 20) {
              return { slug: entrySlug, ext, filePath: p, fromGlobal: dir === GLOBAL_ICON_CACHE };
            }
          }
        }
      } catch {
        // ignore malformed manifest
      }
    }
  }
  return null;
}

function resolveProjectIcons(absProj, rawScenes, fetchIcons = true) {
  const projIconsDir = path.join(absProj, 'icons');
  const allRefs = [];
  const sceneRefs = new Map();
  for (const sc of rawScenes) {
    const refs = collectSceneIconRefs(sc);
    sceneRefs.set(sc.id, refs);
    for (const r of refs) {
      if (!allRefs.includes(r)) allRefs.push(r);
    }
  }

  const iconsMap = {};
  const iconHashes = {};
  const toFetch = [];

  const copyToProjIfGlobal = (found) => {
    if (!found.fromGlobal) return found.filePath;
    fs.mkdirSync(projIconsDir, { recursive: true });
    const dest = path.join(projIconsDir, `${found.slug}${found.ext}`);
    if (!fs.existsSync(dest)) fs.copyFileSync(found.filePath, dest);
    return dest;
  };

  for (const ref of allRefs) {
    const found = findLocalIconFile(absProj, ref);
    if (found) {
      const localPath = copyToProjIfGlobal(found);
      const url = `/icons/${found.slug}${found.ext}`;
      iconsMap[ref] = url;
      iconsMap[normalizeIconSlug(ref)] = url;
      iconHashes[ref] = crypto.createHash('sha256').update(fs.readFileSync(localPath)).digest('hex').slice(0, 12);
    } else {
      toFetch.push(ref);
    }
  }

  if (toFetch.length && fetchIcons && fs.existsSync(ICON_FETCHER_PATH)) {
    try {
      spawnSync(
        'python',
        [ICON_FETCHER_PATH, 'batch', ...toFetch, '--work', absProj, '--size', '256'],
        { stdio: 'pipe', timeout: 60000 }
      );
    } catch {
      // offline-safe: never crash compilation
    }
  }

  const missingIcons = [];
  for (const sc of rawScenes) {
    const refs = sceneRefs.get(sc.id) || [];
    for (const ref of refs) {
      if (iconsMap[ref]) continue;
      const found = findLocalIconFile(absProj, ref);
      if (found) {
        const localPath = copyToProjIfGlobal(found);
        const url = `/icons/${found.slug}${found.ext}`;
        iconsMap[ref] = url;
        iconsMap[normalizeIconSlug(ref)] = url;
        iconHashes[ref] = crypto.createHash('sha256').update(fs.readFileSync(localPath)).digest('hex').slice(0, 12);
      } else {
        missingIcons.push({ sceneId: sc.id, ref });
      }
    }
  }

  return { iconsMap, iconHashes, missingIcons, sceneRefs };
}

export function compileProject(projectDir, opts = {}) {
  const absProj = path.resolve(projectDir);
  const draft = Boolean(opts.draft);
  const fetchIcons = opts.fetchIcons !== false;
  const scenesPath = path.join(absProj, 'scenes.json');
  if (!fs.existsSync(scenesPath)) {
    throw new Error(`scenes.json not found in ${absProj}`);
  }

  const scenesJson = JSON.parse(fs.readFileSync(scenesPath, 'utf8'));
  const timelineRel = scenesJson.timeline || 'timeline.json';
  const timelinePath = path.join(absProj, timelineRel);
  const timeline = fs.existsSync(timelinePath)
    ? JSON.parse(fs.readFileSync(timelinePath, 'utf8'))
    : null;

  const fps = resolveFps(scenesJson, draft);
  const width = draft ? 540 : 1080;
  const height = draft ? 960 : 1920;
  const scale = draft ? 0.5 : 1;
  const blur = !draft;
  const theme = { ...DEFAULT_THEME, ...(scenesJson.theme || {}) };
  const brand = scenesJson.brand || 'islam.aisystem';
  const rawScenes = Array.isArray(scenesJson.scenes) ? scenesJson.scenes : [];

  if (!rawScenes.length) {
    throw new Error('scenes.json contains no scenes');
  }

  const { totalFrames, totalDuration, quantized } = resolveSceneTiming(rawScenes, timeline, fps);
  const { iconsMap, iconHashes, missingIcons, sceneRefs } = resolveProjectIcons(absProj, rawScenes, fetchIcons);
  const allWords = extractAllWords(timeline);
  const captionsEnabled = scenesJson.captions !== false && allWords.length > 0;
  const dualCta = Boolean(
    scenesJson.dualCta ||
      rawScenes.some((s) => s.data && (s.data.ig || s.data.tt))
  );

  const buildDir = path.join(absProj, 'build');
  fs.mkdirSync(path.join(buildDir, 'chunks'), { recursive: true });

  const collectedStyles = [];
  const collectedScripts = [];
  const seenTplAssets = new Set();
  const sceneHtmlBlocks = [];
  const manifestScenes = [];
  const brollLayers = [];
  const slot3dLayers = [];
  const sfxCues = [];

  for (let i = 0; i < rawScenes.length; i++) {
    const sc = rawScenes[i];
    const q = quantized[i];
    const prevTx = i > 0 ? rawScenes[i - 1].tx || 'none' : 'none';
    const tx = sc.tx || 'none';
    const nextTx = i + 1 < rawScenes.length ? rawScenes[i + 1].tx || 'none' : 'none';
    const bg = sc.bg || 'grid';
    const isBroll = bg.startsWith('broll:');
    const brollFile = isBroll ? bg.slice(6).trim() : null;
    const isAlpha = isBroll;
    const bgType = isBroll ? 'broll' : bg === 'dark' ? 'dark' : 'grid';
    const bgPhaseStart = Number((q.start * Number(theme.gridSpeed || 48)).toFixed(4));
    const mascot = sc.mascot || null;
    const fx = sc.fx || null;
    const scIcons = {};
    for (const ref of sceneRefs.get(sc.id) || []) {
      if (iconHashes[ref]) scIcons[ref] = iconHashes[ref];
    }

    let kind = 'html';
    let templateHash = 'none';
    let customHtml = null;
    let customLineCount = null;
    let markup = '';

    if (sc.tpl === 'slot-3d') {
      kind = 'slot-3d';
      const sceneFileAbs = sc.sceneFile ? path.join(absProj, sc.sceneFile) : null;
      const scene3dRaw = sceneFileAbs && fs.existsSync(sceneFileAbs)
        ? fs.readFileSync(sceneFileAbs, 'utf8')
        : '';
      templateHash = computeChunkHash({ slot3d: sc.sceneFile || '', content: scene3dRaw }).slice(0, 16);
      slot3dLayers.push({
        sceneId: sc.id,
        engine: sc.engine || 'motion/engine.js',
        sceneFile: sc.sceneFile || null,
        start: q.start,
        duration: q.duration,
        startFrame: q.startFrame,
        durationFrames: q.durationFrames
      });
    } else if (sc.tpl === 'custom') {
      kind = 'custom';
      customHtml = sc.html || `scenes/${sc.id}.html`;
      const customPath = path.join(absProj, customHtml);
      const rawCustom = fs.existsSync(customPath) ? fs.readFileSync(customPath, 'utf8') : '';
      customLineCount = rawCustom ? rawCustom.split(/\r?\n/).length : 0;
      templateHash = computeChunkHash({ customHtml, rawCustom }).slice(0, 16);

      const parsed = parseTemplateHtml(rawCustom);
      markup = parsed.markup || `<div class="hf-tpl hf-tpl-custom" dir="rtl"></div>`;
      for (const css of parsed.styles) collectedStyles.push(`/* custom:${sc.id} */\n${css}`);
      for (const js of parsed.scripts) collectedScripts.push(`/* custom:${sc.id} */\n${js}`);
    } else {
      const tplPath = path.join(TEMPLATES_DIR, `${sc.tpl}.html`);
      const rawTpl = fs.existsSync(tplPath)
        ? fs.readFileSync(tplPath, 'utf8')
        : `<div class="hf-tpl hf-tpl-${sc.tpl}" dir="rtl"><h1 class="hf-kinetic-ar">${sc.id}</h1></div>`;
      templateHash = computeChunkHash({ tpl: sc.tpl, rawTpl }).slice(0, 16);

      const parsed = parseTemplateHtml(rawTpl);
      markup = parsed.markup;
      if (!seenTplAssets.has(sc.tpl)) {
        seenTplAssets.add(sc.tpl);
        for (const css of parsed.styles) collectedStyles.push(`/* tpl:${sc.tpl} */\n${css}`);
        for (const js of parsed.scripts) collectedScripts.push(`/* tpl:${sc.tpl} */\n${js}`);
      }
    }

    const baseHashPayload = {
      id: sc.id,
      tpl: sc.tpl,
      cam: sc.cam || 'drift',
      tx,
      prevTx,
      nextTx,
      bg,
      data: sc.data || {},
      mascot,
      fx,
      iconHashes: scIcons,
      captions: captionsEnabled,
      words: q.words,
      startFrame: q.startFrame,
      durationFrames: q.durationFrames,
      theme,
      brand,
      templateHash,
      draft,
      fps,
      width,
      height
    };
    const hashFull = computeChunkHash(baseHashPayload);
    const hash = hashFull.slice(0, 16);
    const chunkFile = `build/chunks/${sc.id}_${hash}.mkv`;

    let variants = null;
    const isDualScene =
      dualCta &&
      (sc.tpl === 'cta_end' || (sc.data && (sc.data.ig || sc.data.tt)));
    if (isDualScene) {
      const baseData = { ...(sc.data || {}) };
      delete baseData.ig;
      delete baseData.tt;
      const igData = {
        ...baseData,
        handle: '@your.account',
        ...(sc.data?.ig || {})
      };
      const ttData = {
        ...baseData,
        handle: '@your.account',
        ...(sc.data?.tt || {})
      };
      const igHashFull = computeChunkHash({ ...baseHashPayload, variant: 'ig', data: igData });
      const ttHashFull = computeChunkHash({ ...baseHashPayload, variant: 'tt', data: ttData });
      const igHash = igHashFull.slice(0, 16);
      const ttHash = ttHashFull.slice(0, 16);
      variants = {
        ig: {
          hash: igHash,
          hashFull: igHashFull,
          chunkFile: `build/chunks/${sc.id}_ig_${igHash}.mkv`,
          data: igData
        },
        tt: {
          hash: ttHash,
          hashFull: ttHashFull,
          chunkFile: `build/chunks/${sc.id}_tt_${ttHash}.mkv`,
          data: ttData
        }
      };
    }

    // Auto A2 SFX cues mapped to templates, mascot, fx, and all transitions
    const scData = sc.data || {};
    if (sc.tpl === 'hook_kinetic') {
      sfxCues.push({ at: q.start, file: 'sub_impact.wav', gainDb: -10, sceneId: sc.id, reason: 'tpl:hook_kinetic' });
    } else if (sc.tpl === 'stat_counter') {
      sfxCues.push({ at: Number((q.start + 0.12).toFixed(4)), file: 'pop_bubble.wav', gainDb: -12, sceneId: sc.id, reason: 'tpl:stat_counter' });
      if (/[$%kKmM]/.test(String(scData.value || ''))) {
        sfxCues.push({ at: Number((q.start + Math.min(0.65, q.duration * 0.45)).toFixed(4)), file: 'coin_clink.wav', gainDb: -12, sceneId: sc.id, reason: 'tpl:stat_counter_value' });
      }
    } else if (sc.tpl === 'prompt_demo') {
      sfxCues.push({ at: Number((q.start + 0.14).toFixed(4)), file: 'keystroke.wav', gainDb: -14, sceneId: sc.id, reason: 'tpl:prompt_demo_type1' });
      if (q.duration > 1.2) {
        sfxCues.push({ at: Number((q.start + 0.34).toFixed(4)), file: 'keystroke.wav', gainDb: -14, sceneId: sc.id, reason: 'tpl:prompt_demo_type2' });
      }
      sfxCues.push({ at: Number((q.start + Math.min(0.65, q.duration * 0.45)).toFixed(4)), file: 'mouse_click.wav', gainDb: -12, sceneId: sc.id, reason: 'tpl:prompt_demo_send' });
      if (scData.toggleLabel) {
        sfxCues.push({ at: Number((q.start + Math.min(0.95, q.duration * 0.65)).toFixed(4)), file: 'switch_flip.wav', gainDb: -12, sceneId: sc.id, reason: 'tpl:prompt_demo_toggle' });
      }
    } else if (sc.tpl === 'list_steps') {
      const nItems = Math.min(3, Array.isArray(scData.items) ? scData.items.length : 3);
      for (let k = 0; k < nItems; k++) {
        const offset = Number((k * (q.duration / Math.max(1, nItems)) + 0.1).toFixed(4));
        if (offset < q.duration - 0.1) {
          sfxCues.push({
            at: Number((q.start + offset).toFixed(4)),
            file: k % 2 === 0 ? 'wood_tap.wav' : 'snap_finger.wav',
            gainDb: -13,
            sceneId: sc.id,
            reason: `tpl:list_steps_${k}`
          });
        }
      }
    } else if (sc.tpl === 'split_compare') {
      sfxCues.push({ at: Number((q.start + 0.15).toFixed(4)), file: 'paper_slide.wav', gainDb: -12, sceneId: sc.id, reason: 'tpl:split_compare' });
    } else if (sc.tpl === 'chart_focus') {
      sfxCues.push({ at: Number((q.start + 0.08).toFixed(4)), file: 'riser_subtle.wav', gainDb: -14, sceneId: sc.id, reason: 'tpl:chart_focus_rise' });
      sfxCues.push({ at: Number((q.start + Math.min(0.75, q.duration * 0.5)).toFixed(4)), file: 'bell_chime.wav', gainDb: -13, sceneId: sc.id, reason: 'tpl:chart_focus_peak' });
    } else if (sc.tpl === 'cta_end') {
      if (i > 0) {
        sfxCues.push({ at: Math.max(0, Number((q.start - 0.45).toFixed(4))), file: 'riser_0.5s.wav', gainDb: -13, sceneId: sc.id, reason: 'tpl:cta_end_riser' });
      }
      sfxCues.push({ at: Number((q.start + Math.min(0.6, q.duration * 0.35)).toFixed(4)), file: 'button_click.wav', gainDb: -12, sceneId: sc.id, reason: 'tpl:cta_end_click' });
    } else if (sc.tpl === 'node_flow') {
      sfxCues.push({ at: Number((q.start + 0.12).toFixed(4)), file: 'pop_bubble.wav', gainDb: -12, sceneId: sc.id, reason: 'tpl:node_flow' });
    } else if (sc.tpl === 'repo_showcase') {
      sfxCues.push({ at: Number((q.start + 0.12).toFixed(4)), file: 'metal_latch.wav', gainDb: -12, sceneId: sc.id, reason: 'tpl:repo_showcase' });
    } else if (sc.tpl === 'icon_array') {
      sfxCues.push({ at: Number((q.start + 0.12).toFixed(4)), file: 'glass_clink.wav', gainDb: -12, sceneId: sc.id, reason: 'tpl:icon_array' });
    } else if (sc.tpl === 'ui_device') {
      sfxCues.push({ at: Number((q.start + 0.15).toFixed(4)), file: 'pen_click.wav', gainDb: -13, sceneId: sc.id, reason: 'tpl:ui_device' });
    }

    if (sc.tpl === 'mascot_callout' || mascot) {
      const mState = mascot?.state || '';
      const mFile = mState === 'celebrate' ? 'bell_chime.wav' : 'pop_bubble.wav';
      sfxCues.push({ at: Number((q.start + 0.08).toFixed(4)), file: mFile, gainDb: -12, sceneId: sc.id, reason: 'mascot' });
    }

    const fxArr = Array.isArray(fx) ? fx : fx ? [fx] : [];
    for (const fItem of fxArr) {
      const fStr = String(fItem || '');
      if (fStr === 'burst' || fStr.startsWith('stamp:')) {
        sfxCues.push({ at: Number((q.start + 0.12).toFixed(4)), file: 'pop_bubble.wav', gainDb: -12, sceneId: sc.id, reason: `fx:${fStr.split(':')[0]}` });
      } else if (fStr === 'shake') {
        sfxCues.push({ at: Number((q.start + 0.04).toFixed(4)), file: 'sub_impact.wav', gainDb: -10, sceneId: sc.id, reason: 'fx:shake' });
      }
    }

    const TX_SFX = {
      whip: { file: 'whoosh_fast.wav', gainDb: -11 },
      zoom: { file: 'whoosh_air.wav', gainDb: -11 },
      wipe: { file: 'card_swipe.wav', gainDb: -12 },
      push: { file: 'whoosh_card.wav', gainDb: -11 },
      crossfade: { file: 'whoosh_subtle.wav', gainDb: -13 },
      flash: { file: 'camera_shutter.wav', gainDb: -11 },
      dip: { file: 'sub_heavy_45.wav', gainDb: -11 },
      iris: { file: 'glass_tap.wav', gainDb: -12 },
      glitch: { file: 'electric_pulse.wav', gainDb: -12 }
    };
    if (TX_SFX[tx]) {
      sfxCues.push({
        at: Math.max(0, Number((q.end - 0.15).toFixed(4))),
        file: TX_SFX[tx].file,
        gainDb: TX_SFX[tx].gainDb,
        sceneId: sc.id,
        reason: `tx:${tx}`
      });
    }

    // Optional manual scene.sfx (string or array of strings / { file, at?, gainDb?, anchor? })
    // Intentionally excluded from computeChunkHash so audio-only edits reuse all video chunks!
    const customSfxList = Array.isArray(sc.sfx) ? sc.sfx : sc.sfx ? [sc.sfx] : [];
    for (const entry of customSfxList) {
      const obj = typeof entry === 'string' ? { file: entry } : entry;
      if (!obj || !obj.file) continue;
      let stem = String(obj.file).trim();
      if (!stem.toLowerCase().endsWith('.wav')) stem += '.wav';
      const offset = Number(obj.at || 0);
      const cueAt =
        obj.anchor === 'end'
          ? Math.max(0, Number((q.start - 0.45 + offset).toFixed(4)))
          : Math.max(0, Number((q.start + offset).toFixed(4)));
      sfxCues.push({
        at: cueAt,
        file: stem,
        gainDb: obj.gainDb !== undefined ? Number(obj.gainDb) : -11,
        sceneId: sc.id,
        reason: 'scene:sfx'
      });
    }

    if (isBroll) {
      brollLayers.push({
        sceneId: sc.id,
        file: brollFile,
        start: q.start,
        duration: q.duration,
        startFrame: q.startFrame,
        durationFrames: q.durationFrames,
        scrim: true
      });
    }

    const sceneRecord = {
      id: sc.id,
      index: i,
      tpl: sc.tpl,
      kind,
      start: q.start,
      end: q.end,
      duration: q.duration,
      startFrame: q.startFrame,
      endFrame: q.endFrame,
      durationFrames: q.durationFrames,
      cam: sc.cam || 'drift',
      tx,
      prevTx,
      nextTx,
      bg,
      bgType,
      brollFile,
      isAlpha,
      bgPhaseStart,
      data: variants ? variants.ig.data : (sc.data || {}),
      variants,
      mascot,
      fx,
      icon: sc.icon || null,
      icons: Array.isArray(sc.icons) ? sc.icons : null,
      words: q.words,
      hash,
      hashFull,
      chunkFile,
      customHtml,
      customLineCount,
      engine: sc.tpl === 'slot-3d' ? sc.engine || 'motion/engine.js' : null,
      sceneFile: sc.tpl === 'slot-3d' ? sc.sceneFile || null : null
    };
    manifestScenes.push(sceneRecord);

    if (kind !== 'slot-3d') {
      const bgClass = bgType === 'broll' ? 'hf-bg-alpha' : bgType === 'dark' ? 'hf-bg-dark' : 'hf-bg-grid';
      sceneHtmlBlocks.push(
`    <section class="hf-scene" data-scene-id="${sc.id}" data-tpl="${sc.tpl}" data-start="${q.start}" data-duration="${q.duration}" data-alpha="${isAlpha}">
      <div class="hf-bg-layer ${bgClass}"></div>
      <div class="hf-tx-layer">
        <div class="hf-cam-layer">
${markup}
        </div>
      </div>
    </section>`
      );
    }
  }

  const sfxPath = path.join(buildDir, 'sfx.json');
  fs.writeFileSync(sfxPath, JSON.stringify(sfxCues, null, 2), 'utf8');

  const manifest = {
    schema: 2,
    compiledAt: new Date().toISOString(),
    projectDir: absProj,
    buildDir,
    brand,
    draft,
    blur,
    fps,
    width,
    height,
    scale,
    duration: totalDuration,
    totalFrames,
    timelineFile: timelineRel,
    sfxFile: 'build/sfx.json',
    icons: iconsMap,
    missingIcons,
    captions: captionsEnabled,
    dualCta,
    variants: dualCta ? ['ig', 'tt'] : ['default'],
    theme,
    scenes: manifestScenes,
    compositor: {
      hasAlpha: manifestScenes.some((s) => s.isAlpha),
      hasBroll: brollLayers.length > 0,
      hasSlot3d: slot3dLayers.length > 0,
      brollLayers,
      slot3dLayers
    }
  };

  function buildHtmlForVariant(variantName = null) {
    const runtimeConfig = {
      brand,
      draft,
      blur,
      fps,
      width,
      height,
      scale,
      duration: totalDuration,
      totalFrames,
      captions: captionsEnabled,
      variant: variantName,
      words: captionsEnabled ? allWords : [],
      theme,
      scenes: manifestScenes.map((s) => ({
        id: s.id,
        index: s.index,
        tpl: s.tpl,
        kind: s.kind,
        start: s.start,
        end: s.end,
        duration: s.duration,
        cam: s.cam,
        tx: s.tx,
        prevTx: s.prevTx,
        isAlpha: s.isAlpha,
        bgPhaseStart: s.bgPhaseStart,
        mascot: s.mascot,
        fx: s.fx,
        icon: s.icon,
        icons: s.icons,
        data: variantName && s.variants && s.variants[variantName] ? s.variants[variantName].data : s.data,
        variants: s.variants,
        words: s.words
      }))
    };

    const safeConfigJson = JSON.stringify(runtimeConfig).replace(/<\//g, '<\\/');
    return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=${width}, initial-scale=1.0">
  <title>HyperFrames — ${brand}</title>
  <link rel="stylesheet" href="/runtime/hf-kit.css">
  <style>
${collectedStyles.join('\n\n')}
  </style>
</head>
<body>
  <svg id="hf-svg-defs" width="0" height="0" aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden;">
    <defs>
      <filter id="hf-motion-blur" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur id="hf-blur-fe" in="SourceGraphic" stdDeviation="0 0" />
      </filter>
    </defs>
  </svg>

  <div id="hf-stage" data-composition-id="main" data-width="${width}" data-height="${height}" data-fps="${fps}" data-duration="${totalDuration}">
${sceneHtmlBlocks.join('\n')}
    <div id="hf-safe-guides" aria-hidden="true">
      <div class="hf-guide-top"></div>
      <div class="hf-guide-bottom"></div>
      <div class="hf-guide-right"></div>
    </div>
  </div>

  <script src="/vendor/gsap/gsap.min.js"></script>
  <script src="/runtime/hf_mascot.js"></script>
  <script>window.__HF_ICONS__ = ${JSON.stringify(iconsMap).replace(/<\//g, '<\\/')};</script>
  <script>window.__HF_CONFIG__ = ${safeConfigJson};</script>
  <script src="/runtime/hf_bridge.js"></script>
  <script>
${collectedScripts.join('\n\n')}
  </script>
</body>
</html>
`;
  }

  const indexPath = path.join(buildDir, 'index.html');
  const manifestPath = path.join(buildDir, 'manifest.json');
  fs.writeFileSync(indexPath, buildHtmlForVariant(dualCta ? 'ig' : null), 'utf8');
  if (dualCta) {
    fs.writeFileSync(path.join(buildDir, 'index_ig.html'), buildHtmlForVariant('ig'), 'utf8');
    fs.writeFileSync(path.join(buildDir, 'index_tt.html'), buildHtmlForVariant('tt'), 'utf8');
  }
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');

  return { indexPath, manifestPath, sfxPath, manifest };
}

function safeResolve(baseDir, relPath) {
  const cleaned = decodeURIComponent(relPath).replace(/^\/+/, '');
  const full = path.resolve(baseDir, cleaned);
  if (!full.startsWith(path.resolve(baseDir))) return null;
  return full;
}

export function startServer({ projectDir, buildDir, port = 0 } = {}) {
  const absProj = path.resolve(projectDir);
  const absBuild = path.resolve(buildDir || path.join(absProj, 'build'));

  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      let filePath = null;

      if (urlPath === '/' || urlPath === '/index.html') {
        filePath = path.join(absBuild, 'index.html');
      } else if (urlPath.startsWith('/build/')) {
        filePath = safeResolve(absBuild, urlPath.slice(7));
      } else if (urlPath.startsWith('/runtime/')) {
        filePath = safeResolve(RUNTIME_DIR, urlPath.slice(9));
      } else if (urlPath.startsWith('/vendor/gsap/')) {
        filePath = safeResolve(GSAP_DIST_DIR, urlPath.slice(13));
      } else if (urlPath.startsWith('/fonts/')) {
        filePath = safeResolve(FONTS_DIR, urlPath.slice(7));
      } else if (urlPath.startsWith('/icons/')) {
        const projIcon = safeResolve(path.join(absProj, 'icons'), urlPath.slice(7));
        if (projIcon && fs.existsSync(projIcon)) {
          filePath = projIcon;
        } else {
          filePath = safeResolve(GLOBAL_ICON_CACHE, urlPath.slice(7));
        }
      } else if (urlPath.startsWith('/assets/')) {
        const skillCandidate = safeResolve(SKILL_ASSETS_DIR, urlPath.slice(8));
        if (skillCandidate && fs.existsSync(skillCandidate)) {
          filePath = skillCandidate;
        } else {
          filePath = safeResolve(path.join(absProj, 'assets'), urlPath.slice(8));
        }
      } else if (urlPath.startsWith('/proj/')) {
        filePath = safeResolve(absProj, urlPath.slice(6));
      } else {
        const buildCandidate = safeResolve(absBuild, urlPath);
        if (buildCandidate && fs.existsSync(buildCandidate)) {
          filePath = buildCandidate;
        } else {
          filePath = safeResolve(absProj, urlPath);
        }
      }

      if (!filePath || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(`404 Not Found: ${urlPath}`);
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': 'no-store'
      });
      fs.createReadStream(filePath).pipe(res);
    });

    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        server,
        port: addr.port,
        url: `http://127.0.0.1:${addr.port}`,
        close: () => new Promise((r) => server.close(() => r()))
      });
    });
  });
}

// CLI entrypoint
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const args = process.argv.slice(2);
  const draft = args.includes('--draft');
  const serve = args.includes('--serve');
  const noFetch = args.includes('--no-fetch');
  const portIdx = args.indexOf('--port');
  const port = portIdx >= 0 && args[portIdx + 1] ? Number(args[portIdx + 1]) : 0;
  const projectDir = args.find((a, i) => !a.startsWith('--') && (portIdx < 0 || i !== portIdx + 1));

  if (!projectDir) {
    console.error('Usage: node hf_compile.mjs <project_dir> [--draft] [--serve] [--no-fetch] [--port <n>]');
    process.exit(1);
  }

  try {
    const { indexPath, manifestPath, manifest } = compileProject(projectDir, { draft, fetchIcons: !noFetch });
    console.log(
      `Compiled ${manifest.scenes.length} scenes | ${manifest.width}x${manifest.height} @ ${manifest.fps}fps | ${manifest.duration}s (${manifest.totalFrames}f) | draft=${manifest.draft}`
    );
    console.log(`  index:    ${indexPath}`);
    console.log(`  manifest: ${manifestPath}`);

    if (serve) {
      const srv = await startServer({
        projectDir: manifest.projectDir,
        buildDir: manifest.buildDir,
        port
      });
      console.log(`Serving at ${srv.url}/ (Ctrl+C to stop)`);
    }
  } catch (err) {
    console.error(`hf_compile error: ${err.message}`);
    process.exit(1);
  }
}
