#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { compileProject, startServer, MOTION_DIR, SKILL_DIR } from './hf_compile.mjs';
import { runVerify } from './hf_verify.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const require = createRequire(import.meta.url);

let glArgsFn = () => ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'];
let VF_ENCODE_BASE = 'colorspace=ispace=bt470bg:irange=pc:iprimaries=bt709:itrc=bt709:space=bt709:range=tv:primaries=bt709:trc=bt709:format=yuv420p';
try {
  const chromeFlagsMod = require(path.join(SKILL_DIR, 'scripts', '_chrome_flags.js'));
  if (typeof chromeFlagsMod === 'function') glArgsFn = chromeFlagsMod;
  if (typeof chromeFlagsMod.VF_ENCODE === 'string') {
    // Preserve _compat.sh VF_ENCODE color matrix while ensuring bt709 bitstream tags remain intact
    VF_ENCODE_BASE = chromeFlagsMod.VF_ENCODE.replace(/,?\s*setparams=[^,]+/g, '');
  }
} catch {
  // Use defaults if _chrome_flags.js is unavailable
}

function parseArgs(argv) {
  let projectDir = null;
  let draft = false;
  let fresh = false;
  let noAudio = false;
  let noBed = false;
  let skipVerify = false;
  let platform = null;
  let outDir = null;
  let noFetch = false;
  let allowMissingIcons = false;

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--draft') draft = true;
    else if (a === '--fresh') fresh = true;
    else if (a === '--no-audio') noAudio = true;
    else if (a === '--no-bed') noBed = true;
    else if (a === '--skip-verify') skipVerify = true;
    else if (a === '--no-fetch') noFetch = true;
    else if (a === '--allow-missing-icons') allowMissingIcons = true;
    else if (a === '--platform' && argv[i + 1]) platform = argv[++i].toLowerCase();
    else if (a === '--out-dir' && argv[i + 1]) outDir = argv[++i];
    else if (!a.startsWith('--') && !projectDir) projectDir = a;
  }
  return { projectDir, draft, fresh, noAudio, noBed, skipVerify, platform, outDir, noFetch, allowMissingIcons };
}

function findChromeExecutable() {
  const candidates = [
    process.env.CHROME,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Google\\Chrome\\Application\\chrome.exe') : null,
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium'
  ].filter(Boolean);

  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Chrome/Edge executable not found. Set CHROME env var.');
}

function runFfmpegSync(args, label = 'ffmpeg') {
  const r = spawnSync('ffmpeg', args, { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' });
  if (r.status !== 0) {
    const errTail = (r.stderr || r.stdout || '').trim().slice(-1200);
    throw new Error(`${label} failed (code ${r.status}):\n${errTail}`);
  }
}

/* ── Pure-Node PNG generator for deterministic bottom Gradient Scrim (45% -> 0%) ── */
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crcBuf]);
}

function writeBottomScrimPng(outPath, height, maxAlpha = 0.45) {
  const width = 4;
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = 1 + width * 4;
  const raw = Buffer.alloc(stride * height);
  const startY = Math.floor(height * 0.45); // fade from 0% at 45% height to 45% black at bottom
  for (let y = 0; y < height; y++) {
    const row = y * stride;
    raw[row] = 0; // filter none
    let a = 0;
    if (y >= startY) {
      const u = (y - startY) / Math.max(1, height - 1 - startY);
      a = Math.round(255 * maxAlpha * (u * u));
    }
    for (let x = 0; x < width; x++) {
      const px = row + 1 + x * 4;
      raw[px] = 0;
      raw[px + 1] = 0;
      raw[px + 2] = 0;
      raw[px + 3] = a;
    }
  }
  const idat = zlib.deflateSync(raw, { level: 6 });
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const png = Buffer.concat([sig, pngChunk('IHDR', ihdr), pngChunk('IDAT', idat), pngChunk('IEND', Buffer.alloc(0))]);
  fs.writeFileSync(outPath, png);
}

function resolveBrollPath(projDir, brollFile) {
  if (!brollFile) return null;
  const candidates = [
    path.isAbsolute(brollFile) ? brollFile : null,
    path.join(projDir, brollFile),
    path.join(projDir, 'broll', brollFile),
    path.join(projDir, 'assets', brollFile)
  ].filter(Boolean);
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return null;
}

function findVoFile(projDir) {
  for (const c of [path.join(projDir, 'vo', 'vo_full.wav'), path.join(projDir, 'vo_full.wav')]) {
    if (fs.existsSync(c)) return c;
  }
  return null;
}

function cleanStaleChunks(chunksDir, sceneId, keepBases) {
  if (!fs.existsSync(chunksDir)) return;
  const keepSet = keepBases instanceof Set ? keepBases : new Set([keepBases]);
  for (const f of fs.readdirSync(chunksDir)) {
    if (f.startsWith(`${sceneId}_`) && f.endsWith('.mkv') && !keepSet.has(f)) {
      try { fs.unlinkSync(path.join(chunksDir, f)); } catch { /* ignore */ }
    }
  }
}

async function renderHtmlSceneChunk(page, scene, manifest, chunkPath) {
  const fps = manifest.fps;
  const frameCount = Math.max(1, Number(scene.durationFrames || Math.round(scene.duration * fps)));
  const isAlpha = Boolean(scene.isAlpha);
  const tmpPath = `${chunkPath}.tmp.mkv`;

  const ffArgs = isAlpha
    ? [
        '-y', '-v', 'error',
        '-f', 'image2pipe', '-vcodec', 'png', '-r', String(fps), '-i', '-',
        '-c:v', 'utvideo', '-pix_fmt', 'rgba',
        tmpPath
      ]
    : [
        '-y', '-v', 'error',
        '-f', 'image2pipe', '-vcodec', 'png', '-r', String(fps), '-i', '-',
        '-c:v', 'libx264', '-preset', manifest.draft ? 'ultrafast' : 'fast',
        '-crf', manifest.draft ? '18' : '16', '-pix_fmt', 'yuv420p',
        tmpPath
      ];

  const ff = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
  let stderr = '';
  ff.stderr.on('data', (d) => { stderr += d.toString('utf8'); });

  const exitPromise = new Promise((resolve, reject) => {
    ff.on('error', reject);
    ff.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg chunk ${scene.id} failed (${code}): ${stderr.slice(-800)}`));
    });
  });

  const t0 = Date.now();
  try {
    for (let f = 0; f < frameCount; f++) {
      const localT = f / fps;
      await page.evaluate((id, t) => window.HF.seekScene(id, t), scene.id, localT);
      const pngBuf = await page.screenshot({ type: 'png', omitBackground: isAlpha });
      if (!ff.stdin.write(pngBuf)) {
        await once(ff.stdin, 'drain');
      }
    }
    ff.stdin.end();
    await exitPromise;
  } catch (err) {
    try { ff.kill('SIGKILL'); } catch { /* ignore */ }
    try { if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath); } catch { /* ignore */ }
    throw err;
  }

  fs.renameSync(tmpPath, chunkPath);
  const ms = Date.now() - t0;
  console.log(`  [render] ${scene.id} (${scene.tpl}, ${isAlpha ? 'utvideo-rgba' : 'h264-opaque'}) ${frameCount}f @ ${fps}fps in ${(ms / 1000).toFixed(2)}s`);
}

function renderSlot3dChunk(projDir, scene, manifest, chunkPath) {
  const fps = manifest.fps;
  const W = manifest.width;
  const H = manifest.height;
  const dur = Number(scene.duration || 2);
  const tmpPath = `${chunkPath}.tmp.mkv`;

  // Check if a pre-rendered 3D video chunk already exists
  const preCandidates = [
    scene.sceneFile && /\.(mkv|mp4|mov)$/i.test(scene.sceneFile) ? path.resolve(projDir, scene.sceneFile) : null,
    path.join(projDir, 'renders', `${scene.id}_3d.mp4`),
    path.join(projDir, 'renders', `${scene.id}_3d.mkv`),
    path.join(projDir, 'build', 'chunks', `${scene.id}_3d.mkv`)
  ].filter(Boolean);

  let source3d = preCandidates.find((p) => fs.existsSync(p)) || null;

  // If project.json exists, invoke motion/render.js for isolated 3D range
  if (!source3d && fs.existsSync(path.join(projDir, 'project.json'))) {
    const legacyRender = path.join(MOTION_DIR, 'render.js');
    if (fs.existsSync(legacyRender)) {
      const args = [
        legacyRender, projDir, 'range',
        String(scene.start), String(scene.end),
        '--fps', String(fps)
      ];
      if (manifest.draft) args.push('--scale', '0.5', '--no-blur');
      const r = spawnSync(process.execPath, args, { stdio: 'inherit' });
      if (r.status === 0) {
        const expected = path.join(
          projDir, 'renders',
          `range-${scene.start}-${scene.end}${manifest.draft ? '_s0.5' : ''}.mp4`
        );
        if (fs.existsSync(expected)) source3d = expected;
      }
    }
  }

  if (source3d) {
    runFfmpegSync([
      '-y', '-v', 'error', '-i', source3d,
      '-vf', `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},fps=${fps},setsar=1,format=yuv420p`,
      '-t', dur.toFixed(4), '-c:v', 'libx264', '-preset', 'fast', '-crf', '16',
      tmpPath
    ], `slot-3d ${scene.id}`);
  } else {
    // Deterministic dark placeholder if 3D asset not yet rendered
    runFfmpegSync([
      '-y', '-v', 'error',
      '-f', 'lavfi', '-i', `color=c=#0F172A:s=${W}x${H}:r=${fps}:d=${dur.toFixed(4)}`,
      '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '18', '-pix_fmt', 'yuv420p',
      tmpPath
    ], `slot-3d-fallback ${scene.id}`);
  }

  fs.renameSync(tmpPath, chunkPath);
  console.log(`  [slot-3d] ${scene.id} -> ${path.basename(chunkPath)}`);
}

function compositeAndEncode(projDir, manifest, chunkPaths, outVideoPath) {
  const W = manifest.width;
  const H = manifest.height;
  const fps = manifest.fps;
  const draft = Boolean(manifest.draft);
  const scenes = manifest.scenes;

  const inputs = [];
  const filters = [];
  const concatLabels = [];
  let nextInputIdx = 0;

  const hasBrollOrAlpha = scenes.some((s) => s.isAlpha);
  let scrimInputIdx = -1;
  if (hasBrollOrAlpha) {
    const scrimPath = path.join(manifest.buildDir, `scrim_${H}.png`);
    writeBottomScrimPng(scrimPath, H, 0.45);
    scrimInputIdx = nextInputIdx++;
    inputs.push('-loop', '1', '-i', scrimPath);
  }

  for (let i = 0; i < scenes.length; i++) {
    const sc = scenes[i];
    const dur = Number(sc.duration).toFixed(4);
    const chunkPath = chunkPaths[i];

    if (sc.isAlpha) {
      const brollPath = resolveBrollPath(projDir, sc.brollFile);
      const bgIdx = nextInputIdx++;
      if (brollPath) {
        inputs.push('-stream_loop', '-1', '-i', brollPath);
      } else {
        console.warn(`  [warn] B-Roll missing for ${sc.id} (${sc.brollFile}), using dark backdrop`);
        inputs.push('-f', 'lavfi', '-i', `color=c=#0F172A:s=${W}x${H}:r=${fps}:d=${dur}`);
      }
      const ovIdx = nextInputIdx++;
      inputs.push('-i', chunkPath);

      filters.push(
        `[${bgIdx}:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},fps=${fps},trim=duration=${dur},setpts=PTS-STARTPTS,setsar=1,format=rgba[bg${i}]`
      );
      filters.push(
        `[${scrimInputIdx}:v]scale=${W}:${H},format=rgba[scrim${i}]`
      );
      filters.push(
        `[bg${i}][scrim${i}]overlay=0:0:shortest=1:format=auto[bgsc${i}]`
      );
      filters.push(
        `[${ovIdx}:v]fps=${fps},trim=duration=${dur},setpts=PTS-STARTPTS,setsar=1,format=rgba[ov${i}]`
      );
      filters.push(
        `[bgsc${i}][ov${i}]overlay=0:0:shortest=1:format=auto,format=yuv420p[v${i}]`
      );
      concatLabels.push(`[v${i}]`);
    } else {
      const idx = nextInputIdx++;
      inputs.push('-i', chunkPath);
      filters.push(
        `[${idx}:v]scale=${W}:${H}:flags=lanczos,fps=${fps},trim=duration=${dur},setpts=PTS-STARTPTS,setsar=1,format=yuv420p[v${i}]`
      );
      concatLabels.push(`[v${i}]`);
    }
  }

  // Unified Post-Layer: Concat + fixed-seed Film Grain + subtle Vignette + VF_ENCODE (bt709)
  const grainFilter = draft ? 'noise=alls=2:allf=t+u:all_seed=42' : 'noise=alls=4:allf=t+u:all_seed=42';
  const vignetteFilter = 'vignette=PI/6';
  filters.push(
    `${concatLabels.join('')}concat=n=${scenes.length}:v=1:a=0,${grainFilter},${vignetteFilter},${VF_ENCODE_BASE}[vout]`
  );

  const ffArgs = [
    '-y', '-v', 'error',
    ...inputs,
    '-filter_complex', filters.join(';'),
    '-map', '[vout]',
    '-c:v', 'libx264',
    '-preset', draft ? 'fast' : 'medium',
    '-crf', draft ? '18' : '16',
    '-profile:v', 'high',
    '-pix_fmt', 'yuv420p',
    '-colorspace', 'bt709',
    '-color_primaries', 'bt709',
    '-color_trc', 'bt709',
    '-color_range', 'tv',
    '-bsf:v', 'h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1',
    '-r', String(fps),
    '-t', Number(manifest.duration).toFixed(4),
    '-movflags', '+faststart',
    outVideoPath
  ];

  runFfmpegSync(ffArgs, 'VF_ENCODE composite');
}

function resolveSfxPath(projDir, file) {
  if (!file) return null;
  for (const c of [
    path.join(SKILL_DIR, 'assets', 'sfx', file),
    path.join(projDir, 'sfx', file),
    path.join(projDir, file)
  ]) {
    if (fs.existsSync(c)) return c;
  }
  return null;
}

function loadSfxCues(projDir, manifest) {
  const sfxFile = manifest.sfxFile ? path.resolve(projDir, manifest.sfxFile) : path.join(manifest.buildDir, 'sfx.json');
  if (!fs.existsSync(sfxFile)) return [];
  try {
    const raw = JSON.parse(fs.readFileSync(sfxFile, 'utf8'));
    if (!Array.isArray(raw)) return [];
    const out = [];
    for (const c of raw) {
      const wav = resolveSfxPath(projDir, c.file);
      if (!wav) continue;
      const at = Math.max(0, Number(c.at) || 0);
      const gainDb = Number.isFinite(Number(c.gainDb)) ? Number(c.gainDb) : -12;
      out.push({ at, wav, gainDb });
    }
    return out;
  } catch {
    return [];
  }
}

function muxAudio(projDir, manifest, silentVideoPath, finalPath, { noAudio, noBed }) {
  if (noAudio) {
    fs.copyFileSync(silentVideoPath, finalPath);
    return;
  }

  const audioPy = path.join(MOTION_DIR, 'audio.py');
  const hasProjectJson = fs.existsSync(path.join(projDir, 'project.json'));

  if (hasProjectJson && fs.existsSync(audioPy) && !noBed) {
    const pyArgs = [audioPy, projDir, '--video', silentVideoPath];
    const r = spawnSync('python', pyArgs, {
      stdio: 'inherit',
      env: { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8' }
    });
    if (r.status === 0) {
      const produced = path.join(projDir, 'renders', 'final.mp4');
      if (fs.existsSync(produced) && path.resolve(produced) !== path.resolve(finalPath)) {
        fs.copyFileSync(produced, finalPath);
      }
      if (fs.existsSync(finalPath)) return;
    }
    console.warn('  [warn] audio.py fallback -> direct FFmpeg A2 SFX + VO mux');
  }

  const voPath = findVoFile(projDir);
  const cues = loadSfxCues(projDir, manifest);
  const durStr = Number(manifest.duration).toFixed(4);

  if (voPath || cues.length > 0) {
    const ffInputs = ['-i', silentVideoPath];
    const filters = [];
    const mixLabels = [];

    if (voPath) {
      ffInputs.push('-i', voPath);
      filters.push('[1:a]aformat=sample_rates=48000:channel_layouts=stereo[vo]');
      mixLabels.push('[vo]');
    } else {
      ffInputs.push('-f', 'lavfi', '-i', `anullsrc=r=48000:cl=stereo:d=${durStr}`);
      filters.push('[1:a]anull[vo]');
      mixLabels.push('[vo]');
    }

    cues.forEach((cue, idx) => {
      const inIdx = 2 + idx;
      const delayMs = Math.max(0, Math.round(cue.at * 1000));
      ffInputs.push('-i', cue.wav);
      filters.push(
        `[${inIdx}:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=${cue.gainDb}dB,adelay=${delayMs}|${delayMs}[sfx${idx}]`
      );
      mixLabels.push(`[sfx${idx}]`);
    });

    if (mixLabels.length > 1) {
      filters.push(
        `${mixLabels.join('')}amix=inputs=${mixLabels.length}:duration=first:dropout_transition=0:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[aout]`
      );
    } else {
      filters.push(`${mixLabels[0]}loudnorm=I=-14:TP=-1.5:LRA=11[aout]`);
    }

    runFfmpegSync([
      '-y', '-v', 'error',
      ...ffInputs,
      '-filter_complex', filters.join(';'),
      '-map', '0:v:0', '-map', '[aout]',
      '-c:v', 'copy',
      '-c:a', 'aac', '-b:a', '320k', '-ar', '48000',
      '-t', durStr,
      '-movflags', '+faststart',
      finalPath
    ], 'audio A2 mux');
    return;
  }

  fs.copyFileSync(silentVideoPath, finalPath);
}

function generateContactSheet(projDir, manifest, videoPath, outName = 'contact.png', copyToRoot = true) {
  const dur = Number(manifest.duration || 0);
  const maxT = Math.max(0, dur - 0.05);
  const rawTimes = [0];
  for (const sc of manifest.scenes) {
    const mid = Math.min(Math.max(0, sc.start + sc.duration * 0.5), maxT);
    rawTimes.push(Number(mid.toFixed(3)));
  }
  for (const tailOffset of [5, 3, 1]) {
    if (dur > tailOffset + 0.2) {
      rawTimes.push(Number(Math.min(Math.max(0, dur - tailOffset), maxT).toFixed(3)));
    }
  }
  const times = [...new Set(rawTimes)].sort((a, b) => a - b);

  const tmpDir = path.join(manifest.buildDir, 'contact_frames');
  fs.mkdirSync(tmpDir, { recursive: true });
  const frameFiles = [];

  for (let i = 0; i < times.length; i++) {
    const fp = path.join(tmpDir, `c_${String(i).padStart(3, '0')}.png`);
    runFfmpegSync([
      '-y', '-v', 'error',
      '-ss', String(times[i]),
      '-i', videoPath,
      '-frames:v', '1',
      '-vf', 'scale=360:-1',
      fp
    ], `contact frame ${i}`);
    if (fs.existsSync(fp)) frameFiles.push(fp);
  }

  if (frameFiles.length === 0) return null;

  const cols = Math.min(5, frameFiles.length);
  const rows = Math.ceil(frameFiles.length / cols);
  const rendersContact = path.join(projDir, 'renders', outName);

  runFfmpegSync([
    '-y', '-v', 'error',
    '-framerate', '1',
    '-i', path.join(tmpDir, 'c_%03d.png'),
    '-vf', `tile=${cols}x${rows}:padding=8:margin=8:color=#0F172A`,
    '-frames:v', '1',
    rendersContact
  ], 'contact sheet tile');

  if (copyToRoot) {
    fs.copyFileSync(rendersContact, path.join(projDir, outName));
  }
  fs.rmSync(tmpDir, { recursive: true, force: true });
  return rendersContact;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.projectDir) {
    console.error('Usage: node hf_render.mjs <project_dir> [--draft] [--fresh] [--no-audio] [--no-bed] [--skip-verify] [--platform ig|tt|both] [--out-dir <path>]');
    process.exit(1);
  }

  const projDir = path.resolve(args.projectDir);
  const tStart = Date.now();

  // 1. Compile project
  const { manifest } = compileProject(projDir, { draft: args.draft, fetchIcons: !args.noFetch });

  // 2. Pre-render verification gate
  if (!args.skipVerify) {
    const v = runVerify(projDir, {
      draft: args.draft,
      allowMissingIcons: args.allowMissingIcons,
      noFetch: args.noFetch
    });
    if (!v.ok) {
      for (const line of v.errors) console.error(line);
      process.exit(1);
    }
  }

  const chunksDir = path.join(manifest.buildDir, 'chunks');
  if (args.fresh && fs.existsSync(chunksDir)) {
    fs.rmSync(chunksDir, { recursive: true, force: true });
  }
  fs.mkdirSync(chunksDir, { recursive: true });

  const rendersDir = path.join(projDir, 'renders');
  fs.mkdirSync(rendersDir, { recursive: true });

  // Resolve target platforms (dualCta -> ['ig', 'tt'] by default unless --platform overrides)
  let platforms;
  if (args.platform === 'ig') platforms = ['ig'];
  else if (args.platform === 'tt') platforms = ['tt'];
  else if (args.platform === 'both') platforms = ['ig', 'tt'];
  else if (manifest.dualCta) platforms = ['ig', 'tt'];
  else platforms = ['default'];

  console.log(
    `[hf_render] ${path.basename(projDir)} | ${manifest.width}x${manifest.height} @ ${manifest.fps}fps | ${manifest.duration.toFixed(2)}s | ${manifest.scenes.length} scenes | platforms: ${platforms.join(',')}${args.draft ? ' [DRAFT]' : ''}`
  );

  // 3. Collect unique chunks across platforms (shared s01..s(N-1) rendered ONCE)
  const uniqueTasks = new Map();
  const platformChunkPaths = new Map();
  const keepPerScene = new Map();

  for (const plat of platforms) {
    const pChunks = [];
    for (const sc of manifest.scenes) {
      const v = (plat !== 'default' && sc.variants && sc.variants[plat]) ? sc.variants[plat] : null;
      const chunkRel = v ? v.chunkFile : (sc.chunkFile || path.join('build', 'chunks', `${sc.id}_${sc.hash}.mkv`));
      const chunkHash = v ? v.hash : sc.hash;
      const chunkPath = path.resolve(projDir, chunkRel);
      pChunks.push(chunkPath);

      if (!keepPerScene.has(sc.id)) keepPerScene.set(sc.id, new Set());
      keepPerScene.get(sc.id).add(path.basename(chunkPath));

      if (!uniqueTasks.has(chunkPath)) {
        const htmlEntry = v
          ? `build/index_${plat}.html`
          : (manifest.dualCta ? 'build/index_ig.html' : 'build/index.html');
        uniqueTasks.set(chunkPath, { sc, chunkPath, chunkHash, htmlEntry });
      }
    }
    platformChunkPaths.set(plat, pChunks);
  }

  const toRenderHtml = [];
  const toRender3d = [];
  for (const task of uniqueTasks.values()) {
    if (!args.fresh && fs.existsSync(task.chunkPath) && fs.statSync(task.chunkPath).size > 1024) {
      console.log(`  [cache] ${path.basename(task.chunkPath)} (${task.chunkHash}) -> reused`);
      continue;
    }
    if (task.sc.kind === 'slot-3d' || task.sc.tpl === 'slot-3d') {
      toRender3d.push(task);
    } else {
      toRenderHtml.push(task);
    }
  }

  // 4. Render uncached HTML chunks grouped by htmlEntry in one headless Chromium session
  if (toRenderHtml.length > 0) {
    const srv = await startServer({ projectDir: projDir, buildDir: manifest.buildDir, port: 0 });
    let browser;
    try {
      const chromePath = findChromeExecutable();
      browser = await puppeteer.launch({
        executablePath: chromePath,
        headless: true,
        args: [
          ...glArgsFn(),
          '--disable-background-timer-throttling',
          '--disable-renderer-backgrounding',
          '--disable-backgrounding-occluded-windows',
          '--force-color-profile=srgb',
          '--hide-scrollbars',
          '--mute-audio',
          '--disable-features=CalculateNativeWinOcclusion'
        ]
      });

      const page = await browser.newPage();
      await page.setViewport({ width: manifest.width, height: manifest.height, deviceScaleFactor: 1 });
      page.on('pageerror', (e) => console.error(`  [pageerror] ${e.message}`));

      let loadedEntry = null;
      for (const task of toRenderHtml) {
        if (loadedEntry !== task.htmlEntry) {
          await page.goto(`${srv.url}/${task.htmlEntry}`, { waitUntil: 'load', timeout: 60000 });
          await page.evaluate(async () => {
            if (window.HF && window.HF.readyPromise) await window.HF.readyPromise;
          });
          await page.waitForFunction(() => window.HF && (window.HF.ready || window.HF.error), { timeout: 60000 });
          const bootErr = await page.evaluate(() => window.HF.error);
          if (bootErr) throw new Error(`HF boot error (${task.htmlEntry}): ${bootErr}`);
          loadedEntry = task.htmlEntry;
        }
        await renderHtmlSceneChunk(page, task.sc, manifest, task.chunkPath);
      }
    } finally {
      if (browser) await browser.close();
      await srv.close();
    }
  }

  // 5. Render uncached slot-3d chunks
  for (const task of toRender3d) {
    renderSlot3dChunk(projDir, task.sc, manifest, task.chunkPath);
  }

  for (const [scId, keepSet] of keepPerScene.entries()) {
    cleanStaleChunks(chunksDir, scId, keepSet);
  }

  // 6-9. Composite, Mux A2 SFX + VO, Contact Sheet, and Verify --post per platform
  const deliverables = [];
  for (const plat of platforms) {
    const suffix = plat === 'default' ? '' : `_${plat}`;
    const silentVideoPath = path.join(rendersDir, `video${suffix}.mp4`);
    const finalPath = path.join(rendersDir, `final${suffix}.mp4`);
    const contactName = `contact${suffix}.png`;

    console.log(`  [post:${plat}] compositing chunks + B-Roll scrim + grain + vignette + bt709...`);
    compositeAndEncode(projDir, manifest, platformChunkPaths.get(plat), silentVideoPath);

    muxAudio(projDir, manifest, silentVideoPath, finalPath, {
      noAudio: args.noAudio,
      noBed: args.noBed
    });

    const contactPath = generateContactSheet(projDir, manifest, finalPath, contactName, plat === 'default');
    deliverables.push(finalPath);
    if (contactPath) {
      deliverables.push(contactPath);
      console.log(`  [contact:${plat}] ${path.relative(projDir, contactPath)}`);
    }

    if (!args.skipVerify) {
      const postCheck = runVerify(projDir, { post: true, video: finalPath });
      if (!postCheck.ok) {
        for (const line of postCheck.errors) console.error(line);
        process.exit(1);
      }
    }
  }

  // Optional --out-dir delivery (copies ONLY final*.mp4 and contact*.png)
  if (args.outDir) {
    const outAbs = path.resolve(args.outDir);
    fs.mkdirSync(outAbs, { recursive: true });
    for (const file of deliverables) {
      if (fs.existsSync(file)) {
        fs.copyFileSync(file, path.join(outAbs, path.basename(file)));
      }
    }
    console.log(`  [out-dir] copied ${deliverables.length} deliverables -> ${outAbs}`);
  }

  const totalSec = ((Date.now() - tStart) / 1000).toFixed(2);
  console.log(`[done] ${platforms.map((p) => `final${p === 'default' ? '' : '_' + p}.mp4`).join(' + ')} (${totalSec}s) | verify --post: OK`);
}

main().catch((err) => {
  console.error(`[hf_render] ERROR: ${err.message || err}`);
  process.exit(1);
});
