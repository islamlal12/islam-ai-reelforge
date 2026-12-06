# -*- coding: utf-8 -*-
"""
===================================================================================
Islam AI ReelForge — Official Mascot Renderer & Alpha Overlay Engine (Script 43)
===================================================================================
Renders the official blue mascot (`islambot`) with expressive motion states,
interactive spring physics, and alpha channel (transparency) for direct import into:
- DaVinci Resolve (ProRes 4444 / PNG Sequence)
- CapCut / Premiere / FFMPEG (Transparent WebM / ProRes 4444)

Expressive States:
1. 'idle'      : Breathing float bob, periodic eyelid blinks, gentle thruster pulse.
2. 'pop'       : High-energy pop-in with 10-12% spring overshoot and particle aura.
3. 'pointing'  : Arm gesture and optional laser guide line directing focus to UI cards.
4. 'thinking'  : AI calculating mode with digital scanning eyes and antenna pulses.
5. 'shock'     : Alert / warning reaction with dilated eyes and exclamation trigger.
6. 'celebrate' : Thumbs up, happy arc eyes, victory hops, and celebration aura.
7. 'walk'      : Retro 2-frame walking cycle for traversal across UI bars/steps.

Safety & Standards:
- R_DOWN Protocol: Operates in upper canvas zone (Y: 160-850), never covering human face.
- Color Codes: #0C68E9 (Islam AI Blue), #F97316 (Accent Orange), #0F172A (Deep Slate).
- Zero Emojis in Captions & Speech Bubbles.

Usage:
  python scripts/43_mascot_render.py <output_file> --state pointing --target 350,450 --bubble "نظام الأتمتة"
  python scripts/43_mascot_render.py <output_dir>/mascot_pop.webm --state pop --dur 3.0 --alpha
  python scripts/43_mascot_render.py <output_dir>/mascot_prores.mov --state celebrate --dur 2.5 --prores
===================================================================================
"""

import os
import sys
import json
import argparse
import subprocess
import tempfile
from pathlib import Path

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass

HERE = Path(__file__).resolve().parent
PLUGIN_ROOT = HERE.parent
MOTION_DIR = PLUGIN_ROOT / "motion"
ASSETS_DIR = PLUGIN_ROOT / "assets"

HTML_TEMPLATE = """<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
  <meta charset="utf-8">
  <link href="https://fonts.googleapis.com/css2?family=Readex+Pro:wght@400;600;700;800;900&display=swap" rel="stylesheet">
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      width: 1080px; height: 1920px;
      overflow: hidden;
      background: %BACKGROUND%;
      font-family: 'Readex Pro', sans-serif;
    }
    #cv { display: block; width: 1080px; height: 1920px; }
  </style>
</head>
<body>
  <canvas id="cv" width="1080" height="1920"></canvas>
  <script src="motion-kit.js"></script>
  <script>
    const C = document.getElementById('cv');
    const X = C.getContext('2d');
    const W = 1080, H = 1920;

    window.X = X;
    window.BG = '#FFFFFF';
    window.INK = '#0F172A';
    window.ACC = '#0C68E9';
    window.CLAY = '#F97316';
    window.FONT = 'Readex Pro';

    const CONFIG = %CONFIG_JSON%;

    function draw(t) {
      X.setTransform(1, 0, 0, 1, 0, 0);
      X.clearRect(0, 0, W, H);

      // Draw Mascot
      MK.mascot(t, {
        s: CONFIG.start || 0.1,
        e: CONFIG.end || (CONFIG.dur - 0.2),
        state: CONFIG.state || 'idle',
        x: CONFIG.x || 540,
        y: CONFIG.y || 420,
        size: CONFIG.size || 200,
        facing: CONFIG.facing || 'right',
        target: CONFIG.target || null,
        bubble: CONFIG.bubble || null,
        guideLine: CONFIG.guideLine || false,
        jump: CONFIG.jump || null
      });
    }

    window.draw = draw;
  </script>
</body>
</html>
"""

def generate_mascot_html(work_dir, config, transparent=True):
    work_path = Path(work_dir)
    work_path.mkdir(parents=True, exist_ok=True)

    # Ensure motion-kit.js is available in work_dir
    target_mk = work_path / "motion-kit.js"
    source_mk = HERE / "motion-kit.js"
    if source_mk.exists() and not target_mk.exists():
        import shutil
        shutil.copy2(str(source_mk), str(target_mk))

    bg_style = "transparent" if transparent else "#FFFFFF"
    html_content = HTML_TEMPLATE.replace("%BACKGROUND%", bg_style)
    json_str = json.dumps(config, ensure_ascii=False).replace("</", "<\\/")
    html_content = html_content.replace("%CONFIG_JSON%", json_str)

    out_html = work_path / "mascot_render.html"
    with open(out_html, "w", encoding="utf-8") as f:
        f.write(html_content)

    return out_html

def render_preview_snapshot(out_html, output_image, t=0.8):
    output_path = Path(output_image).resolve()
    output_path.parent.mkdir(parents=True, exist_ok=True)

    try:
        from playwright.sync_api import sync_playwright
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            page = browser.new_page(viewport={"width": 1080, "height": 1920})
            page.goto(out_html.as_uri(), wait_until="networkidle")
            page.evaluate(f"t => window.draw({t})")
            page.screenshot(path=str(output_path), type="png", omit_background=True)
            browser.close()
        print(f"📸 Snapshot rendered successfully: {output_path}")
        return True
    except Exception as e:
        print(f"⚠️ Playwright preview error: {e}")
        return False

def render_video_sequence(out_html, output_video, dur=3.0, fps=30, is_prores=False):
    output_path = Path(output_video).resolve()
    output_path.parent.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory() as tmp_dir:
        tmp_path = Path(tmp_dir)
        total_frames = int(dur * fps)
        print(f"🎬 Rendering {total_frames} frames ({dur}s @ {fps}fps) with transparent alpha...")

        try:
            from playwright.sync_api import sync_playwright
            with sync_playwright() as p:
                browser = p.chromium.launch(headless=True)
                page = browser.new_page(viewport={"width": 1080, "height": 1920})
                page.goto(out_html.as_uri(), wait_until="networkidle")

                for i in range(total_frames):
                    t = i / fps
                    page.evaluate(f"t => window.draw({t:.4f})")
                    frame_path = tmp_path / f"frame_{i:05d}.png"
                    page.screenshot(path=str(frame_path), type="png", omit_background=True)
                    if (i + 1) % 15 == 0 or (i + 1) == total_frames:
                        print(f"  -> Rendered frame {i+1}/{total_frames}")

                browser.close()
        except Exception as e:
            print(f"❌ Frame extraction error: {e}")
            return False

        # Encode with FFmpeg
        print(f"🎞️ Encoding video overlay to: {output_path}")
        input_pattern = str(tmp_path / "frame_%05d.png")

        if is_prores or output_path.suffix.lower() == ".mov":
            # Apple ProRes 4444 (Master standard for DaVinci Resolve)
            cmd = [
                "ffmpeg", "-y", "-framerate", str(fps),
                "-i", input_pattern,
                "-c:v", "prores_ks", "-profile:v", "4444",
                "-pix_fmt", "yuva444p10le",
                str(output_path)
            ]
        elif output_path.suffix.lower() == ".webm":
            # VP9 with Alpha Channel
            cmd = [
                "ffmpeg", "-y", "-framerate", str(fps),
                "-i", input_pattern,
                "-c:v", "libvpx-vp9",
                "-pix_fmt", "yuva420p",
                "-b:v", "2M",
                str(output_path)
            ]
        else:
            # Standard MP4 (with black fallback if alpha not supported by container)
            cmd = [
                "ffmpeg", "-y", "-framerate", str(fps),
                "-i", input_pattern,
                "-c:v", "libx264", "-pix_fmt", "yuv420p",
                str(output_path)
            ]

        try:
            res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
            if res.returncode == 0:
                print(f"✅ Video overlay generated successfully: {output_path}")
                return True
            else:
                print(f"⚠️ FFmpeg encoding error: {res.stderr}")
                return False
        except Exception as ex:
            print(f"⚠️ FFmpeg invocation failed: {ex}")
            return False

def main():
    parser = argparse.ArgumentParser(description="Islam AI ReelForge Mascot Overlay Renderer")
    parser.add_argument("output", help="Output file path (.png, .webm, .mov, or directory)")
    parser.add_argument("--state", choices=["idle", "pop", "pointing", "thinking", "shock", "celebrate", "walk"], default="idle")
    parser.add_argument("--dur", type=float, default=3.0, help="Duration in seconds")
    parser.add_argument("--fps", type=int, default=30, help="Frame rate")
    parser.add_argument("--x", type=float, default=540, help="X position (default 540)")
    parser.add_argument("--y", type=float, default=420, help="Y position in R_DOWN (default 420)")
    parser.add_argument("--size", type=float, default=200, help="Render size in pixels")
    parser.add_argument("--facing", choices=["left", "right"], default="right")
    parser.add_argument("--target", help="Target coordinates for pointing e.g. '300,500'")
    parser.add_argument("--bubble", help="Speech bubble text in Arabic (no emojis)")
    parser.add_argument("--prores", action="store_true", help="Force Apple ProRes 4444 encoding")
    parser.add_argument("--snapshot", action="store_true", help="Render single PNG snapshot only")

    args = parser.parse_args()

    target_coord = None
    if args.target:
        parts = [float(p.strip()) for p in args.target.split(",")]
        target_coord = {"x": parts[0], "y": parts[1]}

    config = {
        "state": args.state,
        "dur": args.dur,
        "x": args.x,
        "y": args.y,
        "size": args.size,
        "facing": args.facing,
        "target": target_coord,
        "bubble": args.bubble,
        "guideLine": bool(target_coord)
    }

    out_file = Path(args.output)
    work_dir = out_file.parent if out_file.suffix else out_file
    work_dir.mkdir(parents=True, exist_ok=True)

    html_path = generate_mascot_html(work_dir, config, transparent=True)

    if args.snapshot or out_file.suffix.lower() in [".png", ".jpg", ".jpeg"]:
        render_preview_snapshot(html_path, out_file, t=min(1.0, args.dur / 2))
    else:
        render_video_sequence(html_path, out_file, dur=args.dur, fps=args.fps, is_prores=args.prores)

if __name__ == "__main__":
    main()
