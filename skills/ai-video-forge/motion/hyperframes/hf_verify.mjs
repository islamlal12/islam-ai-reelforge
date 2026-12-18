#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { compileProject, HYPERFRAMES_DIR, SKILL_DIR } from './hf_compile.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_TPLS = new Set([
  'hook_kinetic',
  'stat_counter',
  'split_compare',
  'list_steps',
  'chart_focus',
  'ui_device',
  'cta_end',
  'mascot_callout',
  'node_flow',
  'prompt_demo',
  'repo_showcase',
  'icon_array',
  'slot-3d',
  'custom'
]);
const ALLOWED_CAMS = new Set(['push', 'pull', 'pan-r', 'drift', 'none']);
const ALLOWED_TXS = new Set([
  'none', 'cut', 'whip', 'zoom', 'wipe',
  'push', 'crossfade', 'flash', 'dip', 'iris', 'glitch'
]);
const ALLOWED_FX = new Set(['burst', 'shake', 'arrow']);

function readJson(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, ''));
}

function parseArgs(argv) {
  let projectDir = null;
  let post = false;
  let draft = false;
  let video = null;
  let platform = null;
  let allowMissingIcons = false;
  let noFetch = false;

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--post') post = true;
    else if (a === '--draft') draft = true;
    else if (a === '--allow-missing-icons') allowMissingIcons = true;
    else if (a === '--no-fetch') noFetch = true;
    else if (a === '--video' && argv[i + 1]) video = argv[++i];
    else if (a === '--platform' && argv[i + 1]) platform = argv[++i];
    else if (!a.startsWith('--') && !projectDir) projectDir = a;
  }
  return { projectDir, post, draft, video, platform, allowMissingIcons, noFetch };
}

function readWavDuration(wavPath) {
  try {
    const buf = fs.readFileSync(wavPath);
    if (buf.length >= 44 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WAVE') {
      let off = 12;
      let byteRate = 0;
      let dataSize = 0;
      while (off + 8 <= buf.length) {
        const id = buf.toString('ascii', off, off + 4);
        const sz = buf.readUInt32LE(off + 4);
        if (id === 'fmt ' && off + 8 + 12 <= buf.length) {
          byteRate = buf.readUInt32LE(off + 8 + 8);
        } else if (id === 'data') {
          dataSize = sz;
        }
        off += 8 + sz + (sz % 2);
      }
      if (byteRate > 0 && dataSize > 0) return dataSize / byteRate;
    }
  } catch {
    // fallback to ffprobe
  }
  const r = spawnSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', wavPath],
    { encoding: 'utf8' }
  );
  if (r.status === 0) {
    const v = parseFloat((r.stdout || '').trim());
    if (Number.isFinite(v) && v > 0) return v;
  }
  return null;
}

function findVoFile(projDir) {
  const candidates = [
    path.join(projDir, 'vo', 'vo_full.wav'),
    path.join(projDir, 'vo_full.wav')
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return null;
}

function findFinalVideos(projDir, explicitVideo, platform) {
  if (explicitVideo) return [path.resolve(explicitVideo)];
  if (platform === 'ig') return [path.join(projDir, 'renders', 'final_ig.mp4')];
  if (platform === 'tt') return [path.join(projDir, 'renders', 'final_tt.mp4')];

  const ig = path.join(projDir, 'renders', 'final_ig.mp4');
  const tt = path.join(projDir, 'renders', 'final_tt.mp4');
  const manifestPath = path.join(projDir, 'build', 'manifest.json');
  let dualCta = false;
  if (fs.existsSync(manifestPath)) {
    try { dualCta = Boolean(readJson(manifestPath).dualCta); } catch { /* ignore */ }
  }
  if (dualCta || platform === 'both' || (fs.existsSync(ig) && fs.existsSync(tt))) {
    const both = [ig, tt].filter((p) => fs.existsSync(p));
    if (both.length > 0) return both;
  }

  for (const c of [
    path.join(projDir, 'renders', 'final.mp4'),
    path.join(projDir, 'renders', 'final-nobed.mp4'),
    path.join(projDir, 'final.mp4')
  ]) {
    if (fs.existsSync(c)) return [c];
  }
  return [];
}

function collectStrings(obj, out = []) {
  if (typeof obj === 'string') {
    out.push(obj);
  } else if (Array.isArray(obj)) {
    for (const item of obj) collectStrings(item, out);
  } else if (obj && typeof obj === 'object') {
    for (const v of Object.values(obj)) collectStrings(v, out);
  }
  return out;
}

function checkRawVideoInHtml(html) {
  const matches = html.match(/<video\b[^>]*>/gi);
  if (!matches) return false;
  const hasDeviceFrame = /hf-device-frame/.test(html);
  for (const tag of matches) {
    const isIntra =
      /data-gop\s*=\s*["']?1["']?/i.test(tag) ||
      /data-intra\s*=\s*["']?(?:1|true)["']?/i.test(tag) ||
      /-g\s*1\b/i.test(tag);
    if (!(hasDeviceFrame && isIntra)) return true;
  }
  return false;
}

function runLocalHyperframesLint(buildDir, compiledHtml, dualCta, errors) {
  const cliMjs = path.join(HYPERFRAMES_DIR, 'node_modules', 'hyperframes', 'bin', 'hyperframes.mjs');
  if (!fs.existsSync(cliMjs)) {
    errors.push('project:hf-struct:local hyperframes CLI missing in node_modules');
    return;
  }

  const bridgePath = path.join(HYPERFRAMES_DIR, 'runtime', 'hf_bridge.js');
  const kitPath = path.join(HYPERFRAMES_DIR, 'runtime', 'hf-kit.css');
  const hasExternalTimelines =
    compiledHtml.includes('/runtime/hf_bridge.js') &&
    fs.existsSync(bridgePath) &&
    fs.readFileSync(bridgePath, 'utf8').includes('__timelines');
  const kitCss =
    compiledHtml.includes('/runtime/hf-kit.css') && fs.existsSync(kitPath)
      ? fs.readFileSync(kitPath, 'utf8').toLowerCase()
      : '';

  const lintTarget = dualCta ? path.join(buildDir, 'index.html') : buildDir;
  const r = spawnSync(process.execPath, [cliMjs, 'lint', '--json', lintTarget], {
    encoding: 'utf8',
    timeout: 20000
  });
  const raw = (r.stdout || '').trim();
  if (!raw) return;
  try {
    const start = raw.indexOf('{');
    const end = raw.lastIndexOf('}');
    if (start >= 0 && end > start) {
      const parsed = JSON.parse(raw.slice(start, end + 1));
      const items = Array.isArray(parsed.findings)
        ? parsed.findings
        : Array.isArray(parsed.issues)
          ? parsed.issues
          : Array.isArray(parsed.errors)
            ? parsed.errors
            : [];
      for (const f of items) {
        const sev = String(f.severity || f.level || '').toLowerCase();
        if (sev === 'error' || sev === 'fatal') {
          const msg = String(f.message || f.rule || 'lint error').replace(/\s+/g, ' ');
          // Static linter cannot resolve /runtime/* served by local HTTP server; verify them on disk instead
          if (dualCta && /Multiple root-level HTML files/i.test(msg)) continue;
          if (hasExternalTimelines && /window\.__timelines/i.test(msg)) continue;
          if (kitCss) {
            const fm = msg.match(/without @font-face declaration:\s*([^.]+)/i);
            if (fm) {
              const fam = fm[1].trim().toLowerCase();
              if (kitCss.includes('@font-face') && kitCss.includes(fam)) continue;
            }
          }
          errors.push(`build:hf-struct:${msg.slice(0, 80)}`);
        }
      }
    }
  } catch {
    if (r.status !== 0 && r.stderr) {
      const line = r.stderr.trim().split(/\r?\n/)[0].slice(0, 80);
      if (line) errors.push(`build:hf-struct:${line}`);
    }
  }
}

function verifyPost(projDir, explicitVideo, platform) {
  const errors = [];
  const videoPaths = findFinalVideos(projDir, explicitVideo, platform);
  if (videoPaths.length === 0) {
    return ['post:post-encode:final.mp4 not found'];
  }

  for (const videoPath of videoPaths) {
    const base = path.basename(videoPath);
    const r = spawnSync(
      'ffprobe',
      [
        '-v', 'error',
        '-show_entries', 'stream=codec_type,color_space,color_primaries,color_transfer,duration:format=duration',
        '-of', 'json',
        videoPath
      ],
      { encoding: 'utf8' }
    );
    if (r.status !== 0) {
      errors.push(`post:post-encode:ffprobe failed on ${base}`);
      continue;
    }

    let probe;
    try {
      probe = JSON.parse(r.stdout || '{}');
    } catch {
      errors.push(`post:post-encode:invalid ffprobe json (${base})`);
      continue;
    }

    const vStream = (probe.streams || []).find((s) => s.codec_type === 'video');
    if (!vStream) {
      errors.push(`post:post-encode:no video stream in ${base}`);
    } else {
      if (vStream.color_space !== 'bt709') {
        errors.push(`post:post-encode:${base} colorspace=${vStream.color_space || 'missing'} expected bt709`);
      }
      if (vStream.color_primaries !== 'bt709') {
        errors.push(`post:post-encode:${base} color_primaries=${vStream.color_primaries || 'missing'} expected bt709`);
      }
      if (vStream.color_transfer !== 'bt709') {
        errors.push(`post:post-encode:${base} color_trc=${vStream.color_transfer || 'missing'} expected bt709`);
      }
    }

    const videoDur = parseFloat(probe.format?.duration || vStream?.duration || 'NaN');
    const tlPath = path.join(projDir, 'timeline.json');
    if (Number.isFinite(videoDur) && fs.existsSync(tlPath)) {
      try {
        const tl = readJson(tlPath);
        const tlDur = Number(tl.duration);
        if (Number.isFinite(tlDur) && tlDur > 0 && Math.abs(videoDur - tlDur) > 0.1) {
          errors.push(`post:post-encode:${base} ${videoDur.toFixed(2)}s != timeline ${tlDur.toFixed(2)}s (>0.1s)`);
        }
      } catch {
        // ignore malformed timeline here
      }
    }

    const voPath = findVoFile(projDir);
    if (Number.isFinite(videoDur) && voPath) {
      const voDur = readWavDuration(voPath);
      if (voDur !== null && Math.abs(videoDur - voDur) > 0.1) {
        errors.push(`post:post-encode:${base} ${videoDur.toFixed(2)}s != vo_full.wav ${voDur.toFixed(2)}s (>0.1s)`);
      }
    }
  }

  return errors;
}

function verifyPre(projDir, { draft = false, allowMissingIcons = false, noFetch = false } = {}) {
  const errors = [];
  const scenesPath = path.join(projDir, 'scenes.json');
  if (!fs.existsSync(scenesPath)) {
    return ['project:hf-struct:scenes.json not found'];
  }

  let scenesJson;
  try {
    scenesJson = readJson(scenesPath);
  } catch (e) {
    return [`project:hf-struct:invalid scenes.json (${e.message})`];
  }

  if (scenesJson.schema !== 2) {
    errors.push(`project:hf-struct:schema must be 2 (got ${scenesJson.schema})`);
  }
  if (!Array.isArray(scenesJson.scenes) || scenesJson.scenes.length === 0) {
    errors.push('project:hf-struct:scenes array is empty');
    return errors;
  }

  // Validate scene keys before compile
  for (let i = 0; i < scenesJson.scenes.length; i++) {
    const sc = scenesJson.scenes[i];
    const id = sc.id || `s${String(i + 1).padStart(2, '0')}`;
    if (!ALLOWED_TPLS.has(sc.tpl)) {
      errors.push(`${id}:hf-struct:invalid tpl "${sc.tpl}"`);
    }
    if (sc.cam && !ALLOWED_CAMS.has(sc.cam)) {
      errors.push(`${id}:hf-struct:invalid cam "${sc.cam}"`);
    }
    if (sc.tx && !ALLOWED_TXS.has(sc.tx)) {
      errors.push(`${id}:hf-struct:invalid tx "${sc.tx}"`);
    }
    if (sc.bg && sc.bg !== 'grid' && sc.bg !== 'dark' && !String(sc.bg).startsWith('broll:')) {
      errors.push(`${id}:hf-struct:invalid bg "${sc.bg}"`);
    }
    if (sc.fx !== undefined && sc.fx !== null) {
      const fxList = Array.isArray(sc.fx) ? sc.fx : [sc.fx];
      for (const item of fxList) {
        const s = String(item || '');
        if (s.startsWith('stamp:')) {
          const txt = s.slice(6).trim();
          if (!txt) errors.push(`${id}:hf-struct:empty stamp fx text`);
          if (/\p{Extended_Pictographic}/u.test(txt)) errors.push(`${id}:safe-zone-rtl:emoji forbidden in fx stamp`);
          if (/\u0640/.test(txt)) errors.push(`${id}:dom-ban:DOM kashida (ـ) forbidden in fx stamp`);
        } else if (!ALLOWED_FX.has(s)) {
          errors.push(`${id}:hf-struct:invalid fx "${s}"`);
        }
      }
    }
    if (sc.mascot && typeof sc.mascot === 'object') {
      const m = sc.mascot;
      if (m.facing !== undefined && m.facing !== 'left' && m.facing !== 'right') {
        errors.push(`${id}:hf-struct:invalid mascot.facing "${m.facing}"`);
      }
      if (m.walk !== undefined && typeof m.walk !== 'boolean' && (typeof m.walk !== 'object' || m.walk === null)) {
        errors.push(`${id}:hf-struct:invalid mascot.walk`);
      }
      if (m.states !== undefined) {
        if (!Array.isArray(m.states)) {
          errors.push(`${id}:hf-struct:mascot.states must be an array`);
        } else {
          for (const st of m.states) {
            if (!st || !Number.isFinite(Number(st.at)) || Number(st.at) < 0 || !String(st.state || '').trim()) {
              errors.push(`${id}:hf-struct:invalid entry in mascot.states`);
              break;
            }
          }
        }
      }
      if (m.target !== undefined) {
        if (!m.target || typeof m.target !== 'object' || !Number.isFinite(Number(m.target.x)) || !Number.isFinite(Number(m.target.y))) {
          errors.push(`${id}:hf-struct:mascot.target requires numeric {x, y}`);
        }
      }
    }
    if (sc.sfx !== undefined && sc.sfx !== null) {
      const sfxList = Array.isArray(sc.sfx) ? sc.sfx : [sc.sfx];
      for (const entry of sfxList) {
        const obj = typeof entry === 'string' ? { file: entry } : entry;
        if (!obj || typeof obj !== 'object' || !String(obj.file || '').trim()) {
          errors.push(`${id}:sfx:invalid scene.sfx entry`);
          break;
        }
        const rawFile = String(obj.file).trim();
        const fileName = rawFile.toLowerCase().endsWith('.wav') ? rawFile : `${rawFile}.wav`;
        const wavSkill = path.join(SKILL_DIR, 'assets', 'sfx', fileName);
        const wavProj = path.join(projDir, 'sfx', fileName);
        if (!fs.existsSync(wavSkill) && !fs.existsSync(wavProj)) {
          errors.push(`${id}:sfx:missing sfx wav ${fileName}`);
          break;
        }
        if (obj.at !== undefined && (!Number.isFinite(Number(obj.at)) || Number(obj.at) < 0)) {
          errors.push(`${id}:sfx:scene.sfx at must be >= 0`);
          break;
        }
        if (obj.anchor !== undefined && obj.anchor !== 'start' && obj.anchor !== 'end') {
          errors.push(`${id}:sfx:scene.sfx anchor must be start|end`);
          break;
        }
      }
    }
  }

  // Ensure compiled build/ exists and is up to date
  const buildDir = path.join(projDir, 'build');
  const manifestPath = path.join(buildDir, 'manifest.json');
  const indexPath = path.join(buildDir, 'index.html');
  let manifest = null;
  try {
    const needsCompile =
      !fs.existsSync(manifestPath) ||
      !fs.existsSync(indexPath) ||
      fs.statSync(scenesPath).mtimeMs > fs.statSync(manifestPath).mtimeMs;
    if (needsCompile) {
      manifest = compileProject(projDir, { draft, fetchIcons: !noFetch }).manifest;
    } else {
      manifest = readJson(manifestPath);
    }
  } catch (e) {
    errors.push(`project:hf-struct:compile failed (${e.message})`);
    return errors;
  }

  const compiledHtml = fs.existsSync(indexPath) ? fs.readFileSync(indexPath, 'utf8') : '';

  // (1) HyperFrames structural / lint check (local binary, no npx)
  if (!compiledHtml.includes('data-start=') || !compiledHtml.includes('data-duration=')) {
    errors.push('build:hf-struct:missing data-start/data-duration in build/index.html');
  }
  runLocalHyperframesLint(buildDir, compiledHtml, Boolean(manifest.dualCta), errors);

  const mScenes = Array.isArray(manifest.scenes) ? manifest.scenes : [];

  // (2) Pacing check (no gap > 3.0s + Frame 0 t=0 non-blank)
  if (mScenes.length > 0) {
    const first = mScenes[0];
    const firstRaw = scenesJson.scenes[0] || {};
    if (Number(first.start || 0) > 0.05) {
      errors.push(`${first.id}:pacing:frame 0 blank (first scene starts at ${first.start}s)`);
    }
    if (first.tpl === 'hook_kinetic') {
      const title = String(firstRaw.data?.title || '').trim();
      if (!title) {
        errors.push(`${first.id}:pacing:frame 0 hook_kinetic missing title`);
      }
    }
    if (first.tpl === 'custom' && firstRaw.html) {
      const p = path.resolve(projDir, firstRaw.html);
      if (fs.existsSync(p)) {
        const ch = fs.readFileSync(p, 'utf8');
        if (/(?:opacity\s*:\s*0(?:\s*;|\s*\}|\s*")|visibility\s*:\s*hidden|display\s*:\s*none)/i.test(ch)) {
          errors.push(`${first.id}:pacing:frame 0 custom scene starts hidden/opacity:0`);
        }
      }
    }
  }

  for (let i = 0; i < mScenes.length; i++) {
    const sc = mScenes[i];
    const rawSc = scenesJson.scenes[i] || {};
    const dur = Number(sc.duration || 0);

    if (i > 0) {
      const prev = mScenes[i - 1];
      const gap = Number(sc.start || 0) - Number(prev.end || 0);
      if (gap > 3.0) {
        errors.push(`${sc.id}:pacing:inter-scene gap ${gap.toFixed(2)}s > 3.0s`);
      }
    }

    // Explicit beats/keyframes check (even if dur <= 3.0)
    const explicitBeats = rawSc.beats || rawSc.data?.beats || rawSc.data?.keyframes;
    if (Array.isArray(explicitBeats) && explicitBeats.length > 0) {
      const pts = [0, ...explicitBeats.map(Number).filter(Number.isFinite), dur].sort((a, b) => a - b);
      let maxGap = 0;
      for (let k = 1; k < pts.length; k++) {
        maxGap = Math.max(maxGap, pts[k] - pts[k - 1]);
      }
      if (maxGap > 3.0) {
        errors.push(`${sc.id}:pacing:beat gap ${maxGap.toFixed(2)}s > 3.0s`);
      }
    } else if (dur > 3.0) {
      let hasSufficientBeats = false;
      if (sc.tpl === 'list_steps') {
        const items = rawSc.data?.items || rawSc.data?.steps || [];
        if (Array.isArray(items) && items.length > 0 && dur / items.length <= 3.0) {
          hasSufficientBeats = true;
        }
      } else if (sc.tpl === 'node_flow') {
        const nodes = rawSc.data?.nodes || [];
        if (Array.isArray(nodes) && nodes.length > 0 && dur / nodes.length <= 3.0) {
          hasSufficientBeats = true;
        }
      } else if (sc.tpl === 'icon_array') {
        const icons = rawSc.data?.icons || [];
        if (Array.isArray(icons) && icons.length > 0 && dur / Math.min(icons.length, 4) <= 3.0) {
          hasSufficientBeats = true;
        }
      } else if (sc.tpl === 'chart_focus') {
        const vals = rawSc.data?.values || rawSc.data?.bars || rawSc.data?.points || [];
        if (Array.isArray(vals) && vals.length > 0 && dur / vals.length <= 3.0) {
          hasSufficientBeats = true;
        }
      } else if (sc.tpl === 'custom' && rawSc.html) {
        const p = path.resolve(projDir, rawSc.html);
        if (fs.existsSync(p)) {
          const ch = fs.readFileSync(p, 'utf8');
          const beatTimes = [];
          for (const m of ch.matchAll(/data-beat\s*=\s*["']?([0-9.]+)["']?/gi)) {
            beatTimes.push(parseFloat(m[1]));
          }
          if (beatTimes.length > 0) {
            const pts = [0, ...beatTimes.filter(Number.isFinite), dur].sort((a, b) => a - b);
            let maxGap = 0;
            for (let k = 1; k < pts.length; k++) maxGap = Math.max(maxGap, pts[k] - pts[k - 1]);
            if (maxGap <= 3.0) hasSufficientBeats = true;
          }
        }
      }
      if (!hasSufficientBeats) {
        errors.push(`${sc.id}:pacing:duration ${dur.toFixed(2)}s > 3.0s without visual beat`);
      }
    }
  }

  // (3) Timeline check (sum of scenes == timeline.json & vo_full.wav within ±0.1s)
  const sumDur = mScenes.reduce((acc, s) => acc + Number(s.duration || 0), 0);
  const tlFile = path.resolve(projDir, scenesJson.timeline || 'timeline.json');
  if (!fs.existsSync(tlFile)) {
    errors.push('timeline:timeline:timeline.json not found');
  } else {
    try {
      const tl = readJson(tlFile);
      const tlDur = Number(tl.duration);
      if (Number.isFinite(tlDur) && tlDur > 0 && Math.abs(sumDur - tlDur) > 0.1) {
        errors.push(`timeline:timeline:scenes ${sumDur.toFixed(2)}s != timeline ${tlDur.toFixed(2)}s (>0.1s)`);
      }
    } catch {
      errors.push('timeline:timeline:invalid timeline.json');
    }
  }
  const voPath = findVoFile(projDir);
  if (voPath) {
    const voDur = readWavDuration(voPath);
    if (voDur !== null && Math.abs(sumDur - voDur) > 0.1) {
      errors.push(`timeline:timeline:scenes ${sumDur.toFixed(2)}s != vo_full.wav ${voDur.toFixed(2)}s (>0.1s)`);
    }
  }

  // (4) Safe-zone-rtl & (5) DOM-ban checks
  if (!/dir\s*=\s*["']rtl["']/i.test(compiledHtml)) {
    errors.push('build:safe-zone-rtl:missing dir="rtl" in compiled HTML');
  }

  const kitCssPath = path.join(HYPERFRAMES_DIR, 'runtime', 'hf-kit.css');
  if (fs.existsSync(kitCssPath)) {
    const kitCss = fs.readFileSync(kitCssPath, 'utf8');
    if (!/letter-spacing\s*:\s*0\b/.test(kitCss)) {
      errors.push('runtime:safe-zone-rtl:hf-kit.css missing letter-spacing: 0');
    }
    if (manifest.captions) {
      const capBlock = kitCss.match(/\.hf-captions-layer\s*\{([^}]*)\}/);
      const botMatch = capBlock ? capBlock[1].match(/bottom\s*:\s*(\d+)px/i) : null;
      if (!botMatch || Number(botMatch[1]) < 300) {
        errors.push(`captions:safe-zone-rtl:.hf-captions-layer bottom=${botMatch ? botMatch[1] : 'missing'}px < 300px`);
      }
    }
  }

  // (4b) Smart Captions zero-emoji check
  if (manifest.captions && Array.isArray(manifest.words)) {
    for (const w of manifest.words) {
      if (/\p{Extended_Pictographic}/u.test(String(w.w || ''))) {
        errors.push('captions:safe-zone-rtl:emoji forbidden in captions words');
        break;
      }
    }
  }

  // (4c) Dual-CTA isolation check (IG @your.account vs TT @your.account)
  if (manifest.dualCta) {
    const igHtmlPath = path.join(buildDir, 'index_ig.html');
    const ttHtmlPath = path.join(buildDir, 'index_tt.html');
    if (!fs.existsSync(igHtmlPath) || !fs.existsSync(ttHtmlPath)) {
      errors.push('dualCta:hf-struct:missing build/index_ig.html or build/index_tt.html');
    }
    const dualScenes = mScenes.filter((s) => s.variants && (s.variants.ig || s.variants.tt));
    if (dualScenes.length === 0) {
      errors.push('dualCta:hf-struct:no scene has variants.ig / variants.tt');
    }
    for (const s of dualScenes) {
      const igStr = JSON.stringify(s.variants?.ig?.data || {});
      const ttStr = JSON.stringify(s.variants?.tt?.data || {});
      if (!igStr.includes('@your.account') || igStr.includes('@your.account')) {
        errors.push(`${s.id}:dualCta:ig variant must contain only @your.account`);
      }
      if (!ttStr.includes('@your.account') || ttStr.includes('@your.account')) {
        errors.push(`${s.id}:dualCta:tt variant must contain only @your.account`);
      }
    }
  }

  // (4d) Auto build/sfx.json validity check
  if (manifest.sfxFile) {
    const sfxPath = path.resolve(projDir, manifest.sfxFile);
    if (!fs.existsSync(sfxPath)) {
      errors.push(`sfx:hf-struct:${manifest.sfxFile} not found`);
    } else {
      try {
        const cues = readJson(sfxPath);
        if (!Array.isArray(cues)) {
          errors.push('sfx:hf-struct:build/sfx.json must be an array');
        } else {
          for (const cue of cues) {
            if (!Number.isFinite(Number(cue.at)) || Number(cue.at) < 0 || !cue.file) {
              errors.push(`sfx:hf-struct:invalid cue in ${manifest.sfxFile}`);
              break;
            }
            const wavSkill = path.join(SKILL_DIR, 'assets', 'sfx', cue.file);
            const wavProj = path.join(projDir, 'sfx', cue.file);
            if (!fs.existsSync(wavSkill) && !fs.existsSync(wavProj)) {
              errors.push(`sfx:hf-struct:missing wav asset ${cue.file}`);
              break;
            }
          }
        }
      } catch {
        errors.push('sfx:hf-struct:invalid JSON in build/sfx.json');
      }
    }
  }

  // (4e) Missing brand/app icons check
  if (!allowMissingIcons && Array.isArray(manifest.missingIcons) && manifest.missingIcons.length > 0) {
    for (const mi of manifest.missingIcons) {
      errors.push(`${mi.sceneId || 'project'}:icon:missing icon ${mi.ref}`);
    }
  }

  for (let i = 0; i < scenesJson.scenes.length; i++) {
    const rawSc = scenesJson.scenes[i];
    const id = rawSc.id || `s${String(i + 1).padStart(2, '0')}`;

    // Check strings in scenes.json (data + mascot + icon/icons) for emojis and DOM kashida
    const strings = collectStrings({
      data: rawSc.data || {},
      mascot: rawSc.mascot || {},
      icon: rawSc.icon || null,
      icons: rawSc.icons || null
    });
    for (const str of strings) {
      if (/\p{Extended_Pictographic}/u.test(str)) {
        errors.push(`${id}:safe-zone-rtl:emoji forbidden in scene copy`);
        break;
      }
    }
    for (const str of strings) {
      if (/\u0640/.test(str)) {
        errors.push(`${id}:dom-ban:DOM kashida (ـ) forbidden`);
        break;
      }
    }

    // Check Escape Hatch (custom HTML)
    if (rawSc.tpl === 'custom' || rawSc.html) {
      const htmlRel = rawSc.html;
      if (!htmlRel) {
        errors.push(`${id}:hf-struct:custom scene missing html path`);
        continue;
      }
      const htmlAbs = path.resolve(projDir, htmlRel);
      if (!fs.existsSync(htmlAbs)) {
        errors.push(`${id}:hf-struct:custom html not found (${htmlRel})`);
        continue;
      }
      const html = fs.readFileSync(htmlAbs, 'utf8');
      const lines = html.replace(/\r\n/g, '\n').split('\n').length;
      if (lines > 40) {
        errors.push(`${id}:safe-zone-rtl:escape hatch ${lines} lines > 40`);
      }
      if (/[\u0600-\u06FF]/.test(html) && !/dir\s*=\s*["']rtl["']/i.test(html)) {
        errors.push(`${id}:safe-zone-rtl:Arabic custom HTML missing dir="rtl"`);
      }
      if (/letter-spacing\s*:\s*(?!0(?:px|em|rem|%)?\b|normal\b)[+-]?[0-9.]+/i.test(html)) {
        errors.push(`${id}:safe-zone-rtl:non-zero letter-spacing forbidden`);
      }
      if (/\p{Extended_Pictographic}/u.test(html)) {
        errors.push(`${id}:safe-zone-rtl:emoji forbidden in custom HTML`);
      }
      if (checkRawVideoInHtml(html)) {
        errors.push(`${id}:dom-ban:raw <video> forbidden outside hf-device-frame (-g 1)`);
      }
      if (/\brequestAnimationFrame\b/.test(html)) {
        errors.push(`${id}:dom-ban:requestAnimationFrame forbidden`);
      }
      if (/\u0640/.test(html)) {
        errors.push(`${id}:dom-ban:DOM kashida (ـ) forbidden`);
      }
    }
  }

  // Also check compiled HTML globally for dom-ban violations
  if (checkRawVideoInHtml(compiledHtml)) {
    errors.push('build:dom-ban:raw <video> forbidden in compiled HTML');
  }
  if (/\brequestAnimationFrame\b/.test(compiledHtml)) {
    errors.push('build:dom-ban:requestAnimationFrame forbidden in compiled HTML');
  }

  return errors;
}

export function runVerify(projDir, opts = {}) {
  const absDir = path.resolve(projDir);
  const errors = opts.post
    ? verifyPost(absDir, opts.video, opts.platform)
    : verifyPre(absDir, {
        draft: Boolean(opts.draft),
        allowMissingIcons: Boolean(opts.allowMissingIcons),
        noFetch: Boolean(opts.noFetch)
      });
  // Deduplicate and cap at 5 lines
  const unique = [...new Set(errors)].slice(0, 5);
  return { ok: unique.length === 0, errors: unique };
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.projectDir) {
    console.log('cli:usage:node hf_verify.mjs <project_dir> [--post]');
    process.exit(1);
  }
  try {
    const res = runVerify(args.projectDir, args);
    if (res.ok) {
      console.log('OK');
      process.exit(0);
    }
    for (const line of res.errors) {
      console.log(line);
    }
    process.exit(1);
  } catch (e) {
    const msg = String(e?.message || e).replace(/\s+/g, ' ').slice(0, 100);
    console.log(`project:fatal:${msg}`);
    process.exit(1);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  main();
}
