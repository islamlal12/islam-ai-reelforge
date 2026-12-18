# HyperFrames Motion API (`HF-API` — Schema v2)

Local deterministic 2D/faceless HTML/CSS/GSAP engine (`motion/hyperframes/`, no `npx`). Single clock: `timeline.json` (matched to `vo_full.wav`).

## Templates (`tpl`) — 12 Built-ins + `slot-3d` + `custom`

| `tpl` | Use & Visual Identity | Required `data` / Fields | Pacing (`<= 3.0s`) |
| :--- | :--- | :--- | :--- |
| `hook_kinetic` | Huge `Readex Pro` VF (`wght` 400→700, `<= 5` words) + `#F97316` | `{ title, accent }` | **`t=0` visible** + `0.3s` Zoom Punch |
| `stat_counter` | Large Western number (`dir="ltr"`, `#0C68E9`) + Arabic label | `{ value, label }` | Deterministic count-up + end pulse |
| `split_compare` | Two-card comparison (bad/good, before/after) | `{ bad, good }` | `clip-path` reveal + `#F97316` winner |
| `list_steps` | 3 numbered steps synced to `timeline.json` | `{ items: [s1, s2, s3] }` | Active highlight + dim others `<= 3.0s` |
| `chart_focus` | Clean SVG bar/line chart | `{ labels, values, peakIndex }` | Path draw + single `#F97316` peak |
| `ui_device` | Phone/browser frame (`hf-device-frame`) for UI/app shots | `{ frame, media, focus: [x,y] }` | Focus cursor + smooth zoom |
| `mascot_callout` | `IslamBot` (`scene.mascot`) + RTL bubble + key takeaway card | `{ title, accent? }` + `mascot` | Spring pop + bubble reveal `<= 3.0s` |
| `node_flow` | 3–4 connected AI/automation nodes + `#F97316` energy pulses | `{ title?, nodes, highlightIndex? }` | Wire pulse + active node `<= 2.5s` |
| `prompt_demo` | Typewriter prompt bar + SVG cursor click ripple + toggle pill | `{ prompt, button?, toggleLabel?, toggleOn? }` | Typewriter + click + toggle `<= 3.0s` |
| `repo_showcase` | Open-source/GitHub card + SVG platform badges + optional stamp | `{ name, subtitle?, license?, stars?, platforms?, stamp? }` | Badge stagger + slam stamp |
| `icon_array` | Responsive grid of original app/brand logos (`HF.renderIcon`) | `{ title?, icons: [str|{icon,label}], subtitle? }` | Staggered spring + pulse `<= 2.5s` |
| `cta_end` | Clean outro (`@your.account` IG w/ `commentBox` / `@your.account` TT) | `{ handle?, cta, keyword? }` (or `ig`/`tt`) | Keyword type/reveal + closing pulse |
| `slot-3d` | Isolated Three.js chunk (`motion/engine.js`) | `engine`, `sceneFile` | Rendered standalone, FFmpeg concat |
| `custom` | Escape Hatch: `scenes/sXX.html` (**`<= 40` lines**) | `html: "scenes/sXX.html"` | Must pass all `hf_verify.mjs` gates |

## Motion, Brand, FX & Mascot Keys

- **`cam`**: `push` | `pull` | `pan-r` | `drift`  |  **`tx`**: `whip` | `zoom` | `wipe` | `push` | `crossfade` | `flash` | `dip` | `iris` | `glitch` | `cut` | `none`
- **`bg`**: `grid` (opaque `white_grid_bg`, skips Alpha) | `dark` (opaque) | `broll:<file.mp4>` (RGBA `utvideo` overlay over FFmpeg B-Roll)
- **`fps`**: `"auto"` (`30fps` B-Roll/heavy DOM, `60fps` pure typography)  |  **`captions`**: `true` (default when `words` exist; `#F97316` pill, `bottom >= 300px`)
- **`dualCta`**: `true` (shares `s01..s(N-1)` chunks; isolates `@your.account` IG & `@your.account` TT `cta_end` chunks)
- **`fx`** (string or array): `"burst"` (SVG particles) | `"shake"` (0.28s camera shake) | `"stamp:<text>"` (slamming Arabic stamp) | `"arrow"` (curved SVG arrow)
- **`mascot`** (any scene): `{ state: "idle|pop|pointing_right|pointing_left|thinking|shock|celebrate|walk_1", pos: "bl|br|tl|tr", bubble?, scale?, walk?, from?, to?, facing?: "left|right", states?: [{at, state}], target?: {x, y} }`
- **Icons (`47_icon_fetcher.py`)**: Use `scene.icon`/`icons`, `data.icon`/`icons`/`platforms`, or `{ label, icon }` in `node_flow` / `{ text, icon }` in `list_steps`. Cached in `~/.video-ad-editor/icons/` & `<proj>/icons/` (offline-safe; pass `--no-fetch` to skip network).
- **Auto `sfx.json` (`A2`) + `scene.sfx`**: `hf_compile.mjs` auto-maps rich cues per template/`tx`/`fx` (`-14 LUFS`). Override/add via `scene.sfx` (string or `{ file, at?, gainDb?, anchor?: "start"|"end" }`) using any stem in `assets/sfx/` (e.g. `riser_0.5s`, `keystroke`, `bell_chime`, `electric_pulse`, `camera_shutter`, `coin_clink`, `switch_flip`, `snap_finger`, `glass_tap`, `paper_slide`, `sub_heavy_45`); audio-only (no chunk re-render).

## Minimal `scenes.json` (Schema v2)

```json
{
  "schema": 2, "brand": "islam.aisystem", "fps": "auto", "captions": true, "dualCta": true, "timeline": "timeline.json",
  "theme": { "primary": "#0C68E9", "accent": "#F97316", "bg": "#F8FAFC", "text": "#0F172A", "gridSpeed": 48 },
  "scenes": [
    { "id": "s01", "tpl": "hook_kinetic", "words": [0, 7], "cam": "push", "tx": "whip", "bg": "grid", "fx": "shake",
      "data": { "title": "الذكاء الاصطناعي يسرق وقتك", "accent": "يسرق وقتك" } },
    { "id": "s02", "tpl": "mascot_callout", "words": [8, 16], "cam": "drift", "tx": "zoom", "bg": "broll:clip.mp4",
      "mascot": { "state": "pointing_right", "pos": "bl", "walk": true, "target": { "x": 540, "y": 720 }, "bubble": "ركّز هنا" },
      "fx": ["burst", "stamp:مجاني"], "data": { "title": "وفر 80% من وقتك اليومي", "accent": "80%" } },
    { "id": "s03", "tpl": "cta_end", "words": [17, 25], "cam": "pull", "tx": "none", "bg": "grid",
      "data": { "cta": "اكتب كلمة نظام في التعليقات", "keyword": "نظام" } }
  ]
}
```

## Hard Rules (Enforced by `hf_verify.mjs`)

- **Frame 0 (`t=0`)**: Never start blank or `opacity: 0`; `s01` must be visible & kinetic immediately.
- **Arabic RTL & Digits**: `dir="rtl"` + `letter-spacing: 0` on Arabic; `dir="ltr"` + Western digits (`1 2 3`, `Inter` `tabular-nums`); **0 emojis** (incl. `stamp:`); no DOM kashida.
- **DOM Ban**: No raw `<video>` inside HTML (B-Roll composites in FFmpeg; only All-Intra `-g 1` inside `hf-device-frame` allowed) and no `requestAnimationFrame`.
- **Safe-Zone & Dual CTA**: `bottom >= 300px` clear for captions; `timeline` sum within `±0.1s` of `vo_full.wav`; `dualCta` enforces IG/TT handle isolation.

## CLI Commands (Run from `ai-video-forge` root)

```powershell
# 1. Verify (prints "OK" or <=5 lines id:rule:msg)
node motion/hyperframes/hf_verify.mjs <proj>

# 2. Fast draft preview (540x960 @ 30fps, no blur)
node motion/hyperframes/hf_render.mjs <proj> --draft

# 3. Full render (Chunked Resume + A2 SFX + Post-Layer + contact*.png + --post verify)
node motion/hyperframes/hf_render.mjs <proj> [--platform ig|tt|both] [--out-dir <path>] [--no-fetch]
```
