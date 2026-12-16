# -*- coding: utf-8 -*-
"""
===================================================================================
ReelForge AI — Zero-Click AI Video & Reels Editor
Autonomous AI-driven Video Production Engine
===================================================================================
Automates high-retention video editing directly from code:
- Removes dead air & stutters automatically
- Transcribes with word-level Arabic timestamps using high-tier Whisper
- Adds kinetic Arabic captions with customizable styling (Default: Sleek Slate & Sky Blue, Cairo font)
- Dynamic camera zooms and face-tracking reframe
- Broadcast audio mastering to -14.0 LUFS
- Multi-platform exports: Final MP4 + CapCut Project + DaVinci Resolve Timeline (FCPXML)
- First-frame cover injection (0.1s) respecting the 1080x1080 safe zone
- MANDATORY GATE: Pre-editing full Storyboard ledger generation & user approval before cutting/rendering
===================================================================================
"""

import os
import sys
import json
import shutil
import argparse
import subprocess
from pathlib import Path

# Fix Windows console UTF-8 output
try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass

ROOT_DIR = Path(__file__).resolve().parent
SCRIPTS_DIR = ROOT_DIR / "scripts"
FONTS_DIR = ROOT_DIR / "motion" / "fonts"

# Islam AI Brand Theme & Identity (High-retention Orange & Blue with Readex Pro)
DEFAULT_THEME = {
    "bg": "#0B0F19",       # Deep Brand Dark (#0B0F19 / #0F172A)
    "ink": "#FFFFFF",      # Crisp White Text
    "acc": "#F97316",      # Islam AI Orange Accent
    "clay": "#0C68E9",     # Islam AI Primary Blue
    "mut": "#94A3B8",      # Muted Subtext
    "font": "Readex Pro",  # Islam AI Brand Font (Readex Pro Bold)
    "capStyle": "card",    # High-contrast modern card caption style
    "grade": False,
    "faceAnchor": 0.30
}

# Permanent official Islam AI accounts memory
DEFAULT_SOCIALS = {
    "instagram": {
        "name": "Islam | Ai Educator",
        "handle": "@your.account",
        "cta": "اكتب 'تطبيق' بالتعليقات وأرسل لك الرابط"
    },
    "tiktok": {
        "name": "Islam | AI Systems Strategist",
        "handle": "@your.account",
        "cta": "الرابط في البايو أو تفضل على إنستغرام"
    },
    "youtube": {
        "name": "العلوي إسلام | Laloui Islam",
        "handle": "your-channel",
        "cta": "اشترك بالقناة وفعّل جرس التنبيهات"
    }
}

def banner():
    print(r"""
===============================================================================
       ____           __ ______                       ___    ____ 
      / __ \___  ___ / // ____/___  _________ ____   /   |  /  _/ 
     / /_/ / _ \/ _ \/ // /_  / __ \/ ___/ __ `/ _ \ / /| |  / /   
    / _, _/  __/  __/ // __/ / /_/ / /  / /_/ /  __// ___ |_/ /    
   /_/ |_|\___/\___/_//_/    \____/_/   \__, /\___//_/  |_/___/    
                                       /____/                      
                  Autonomous AI Video & Reels Engine               
===============================================================================
    """)

def check_dependencies():
    """Verify system prerequisites (ffmpeg, node, python)."""
    missing = []
    for cmd in ["ffmpeg", "ffprobe", "node"]:
        if not shutil.which(cmd):
            missing.append(cmd)
    if missing:
        print(f"⚠️  Missing prerequisites: {', '.join(missing)}")
        print("Please ensure FFmpeg and Node.js are installed and in your system PATH.")
        if "ffmpeg" in missing:
            print("  - Install FFmpeg: https://ffmpeg.org/download.html")
        if "node" in missing:
            print("  - Install Node.js: https://nodejs.org/")
        return False
    return True

def setup_workdir(video_path, work_dir, theme_override=None, platform_choice="all", quiet=False):
    """Initializes workspace directory and sets up theme & configuration."""
    work = Path(work_dir).resolve()
    work.mkdir(parents=True, exist_ok=True)
    
    # Check if a user profile exists from onboarding
    env_home = os.environ.get("VIDEO_FORGE_HOME") or os.environ.get("VAE_HOME")
    user_data_dir = Path(env_home) if env_home else (ROOT_DIR / "user_data")
    home_profile = user_data_dir / "profile.json"
    theme_data = DEFAULT_THEME.copy()
    socials_data = DEFAULT_SOCIALS.copy()
    
    if home_profile.exists():
        try:
            p = json.loads(home_profile.read_text(encoding="utf-8"))
            idn = p.get("identity") or {}
            cols = idn.get("colors")
            if cols:
                theme_data.update(cols)
            if p.get("font") and p["font"] != "auto":
                theme_data["font"] = p["font"]
            if p.get("capStyle") and p["capStyle"] != "auto":
                theme_data["capStyle"] = p["capStyle"]
            if p.get("socials"):
                socials_data.update(p["socials"])
        except Exception:
            pass

    # Embed Islam AI accounts & platform configuration
    theme_data["socials"] = socials_data
    theme_data["platform"] = platform_choice
    
    plat_key = platform_choice.lower()
    if plat_key in socials_data:
        active = socials_data[plat_key]
    else:
        active = socials_data.get("instagram", list(socials_data.values())[0])
    theme_data["active_social"] = active
    theme_data["handle"] = active["handle"]
    theme_data["cta"] = active["cta"]

    # Copy source video
    src_video = work / "src.mp4"
    if not src_video.exists():
        if not quiet:
            print(f"📁 Copying source video into workspace -> {src_video}")
        shutil.copy2(video_path, src_video)
        
    # Write theme.json
    theme_file = work / "theme.json"
    if theme_override:
        theme_data.update(theme_override)
    with open(theme_file, "w", encoding="utf-8") as f:
        json.dump(theme_data, f, ensure_ascii=False, indent=2)
        
    return work, src_video

def extract_audio(src_video, work):
    """Extracts high quality audio for silence detection and transcription."""
    a_wav = work / "a.wav"
    if not a_wav.exists():
        print("🔊 Extracting audio from video...")
        cmd = [
            "ffmpeg", "-v", "error", "-y",
            "-i", str(src_video),
            "-vn", "-ar", "16000", "-ac", "1",
            str(a_wav)
        ]
        subprocess.run(cmd, check=True)
    return a_wav

def denoise_audio(work, strength=0.85, engine="auto", model="default"):
    """Intelligently cleans background noise (AC, street, hiss) via AI DeepFilterNet / FFmpeg FFT."""
    denoise_script = SCRIPTS_DIR / "02c_denoise.py"
    if denoise_script.exists():
        print(f"🧹 Running intelligent audio denoising (Engine: {engine}, Strength: {strength}, Model: {model})...")
        cmd = [sys.executable, str(denoise_script), str(work), "--engine", engine, "--strength", str(strength), "--model", model]
        try:
            subprocess.run(cmd, check=True)
        except Exception as e:
            print(f"⚠️ Audio denoising skipped or non-fatal error: {e}. Continuing pipeline.")

def run_silence_cut(work):
    """Analyzes audio and generates cut.json to eliminate dead air."""
    print("✂️  Analyzing silences and hesitations...")
    cut_script = SCRIPTS_DIR / "01_cut_plan.py"
    if cut_script.exists():
        cmd = [sys.executable, str(cut_script), str(work)]
        subprocess.run(cmd, check=True)

def run_transcription(work, model_tier="large-v3-turbo"):
    """Transcribes audio with word-level Arabic timestamps & cleans stutters."""
    print(f"🎙️  Running word-level Arabic transcription (Whisper: {model_tier})...")
    transcribe_script = SCRIPTS_DIR / "01b_transcribe.py"
    cmd = [sys.executable, str(transcribe_script), str(work), "--model", model_tier]
    subprocess.run(cmd, check=True)

def generate_captions(work):
    """Builds animated caption cards on the active timeline."""
    print("💬 Generating animated captions...")
    caps_script = SCRIPTS_DIR / "02_captions.py"
    cmd = [sys.executable, str(caps_script), str(work)]
    subprocess.run(cmd, check=True)

def fetch_project_icons(work, extra_icons=None):
    """Auto-extracts mentioned tools/objects and caches icons into <work>/icons/ (non-fatal)."""
    icon_script = SCRIPTS_DIR / "47_icon_fetcher.py"
    if not icon_script.exists():
        print("⚠️ 47_icon_fetcher.py script not found, skipping icon extraction.")
        return

    work_path = Path(work).resolve()
    print("🧩 Extracting & caching project icons...")
    try:
        subprocess.run([sys.executable, str(icon_script), "extract", str(work_path)], check=False)
    except Exception as e:
        print(f"⚠️ Icon extract skipped or non-fatal error: {e}")

    if extra_icons:
        if isinstance(extra_icons, str):
            names = [n.strip() for n in extra_icons.split(",") if n.strip()]
        else:
            names = [str(n).strip() for n in extra_icons if str(n).strip()]
        if names:
            print(f"🧩 Fetching extra requested icons: {', '.join(names)}...")
            try:
                subprocess.run(
                    [sys.executable, str(icon_script), "batch", *names, "--work", str(work_path)],
                    check=False,
                )
            except Exception as e:
                print(f"⚠️ Extra icon batch fetch note: {e}")

def run_text_hook(work, hook_text=None, style="card-orange", bg="orange"):
    """
    Applies viral first-5-seconds text hook engine:
    1. If hook_text is provided, applies it via scripts/22_hook.py apply.
    2. If hook_text is None, analyzes speech via 22_hook.py suggest.
    3. Renders transparent overlay text_hook.png for DaVinci Resolve & CapCut.
    """
    hook_script = SCRIPTS_DIR / "22_hook.py"
    if not hook_script.exists():
        print("⚠️ 22_hook.py script not found, skipping text hook.")
        return

    work_path = Path(work).resolve()
    theme_file = work_path / "theme.json"
    
    # Check if hook already exists in theme.json
    existing_hook = None
    if theme_file.exists():
        try:
            th = json.loads(theme_file.read_text(encoding="utf-8"))
            existing_hook = th.get("hook")
        except Exception:
            pass

    if hook_text:
        print(f"🪝 Applying viral text hook: '{hook_text}' (Style: {style}, BG: {bg})...")
        cmd_apply = [
            sys.executable, str(hook_script), "apply", str(work_path),
            hook_text,
            "--style", style,
            "--bg", bg,
            "--dur", "5.0"
        ]
        subprocess.run(cmd_apply, check=True)
    elif not existing_hook:
        print("🪝 Analyzing first 5 seconds of speech to suggest viral text hooks...")
        cmd_suggest = [sys.executable, str(hook_script), "suggest", str(work_path)]
        try:
            subprocess.run(cmd_suggest, check=False)
        except Exception as e:
            print(f"⚠️ Text hook suggest note: {e}")

    # Render transparent PNG for NLE timeline overlays
    print("🎨 Rendering transparent text hook overlay (text_hook.png)...")
    cmd_render = [sys.executable, str(hook_script), "render_png", str(work_path), "--out", "text_hook.png"]
    try:
        subprocess.run(cmd_render, check=True)
    except Exception as e:
        print(f"⚠️ Warning: text_hook.png render failed or skipped: {e}")

def apply_zooms_and_cuts(work):
    """Applies dynamic camera cuts and visual pacing zooms."""
    print("🔍 Applying smart cuts & camera zooms...")
    zoom_script = SCRIPTS_DIR / "03_cut_zoom.py"
    if zoom_script.exists():
        cmd = [sys.executable, str(zoom_script), str(work)]
        subprocess.run(cmd, check=True)

def render_motion_frames(work):
    """Renders motion graphics and captions into video overlay frames."""
    print("🎨 Rendering kinetic captions & motion graphics frames...")
    render_script = SCRIPTS_DIR / "04_render_frames.js"
    if render_script.exists():
        cmd = ["node", str(render_script), str(work)]
        subprocess.run(cmd, check=True)

def master_final_video(work):
    """Encodes final video and masters broadcast audio to -14.0 LUFS."""
    print("🎛️  Mastering video & audio (-14.0 LUFS Broadcast Standard)...")
    master_script = SCRIPTS_DIR / "06_encode_master.py"
    cmd = [sys.executable, str(master_script), str(work)]
    subprocess.run(cmd, check=True)

def export_capcut(work):
    """Generates an editable CapCut desktop project."""
    print("🎞️  Exporting editable CapCut project...")
    capcut_script = SCRIPTS_DIR / "40_capcut.py"
    if capcut_script.exists():
        cmd = [sys.executable, str(capcut_script), str(work)]
        try:
            subprocess.run(cmd, check=False)
        except Exception as e:
            print(f"Note: CapCut export skipped: {e}")

def export_davinci(work, auto_import=False):
    """Generates an editable DaVinci Resolve project and timeline package."""
    print("🎞️  Exporting universal DaVinci Resolve timeline (FCPXML v1.8/v1.9)...")
    davinci_script = SCRIPTS_DIR / "42_davinci_export.py"
    if davinci_script.exists():
        cmd = [sys.executable, str(davinci_script), str(work)]
        if auto_import:
            cmd.append("--import")
        try:
            subprocess.run(cmd, check=False)
        except Exception as e:
            print(f"Note: DaVinci Resolve export skipped: {e}")

def run_logged(cmd, log_path, quiet=False, check=True):
    """Run subprocess redirecting verbose output to log_path when quiet=True to save LLM tokens."""
    log_path = Path(log_path)
    log_path.parent.mkdir(parents=True, exist_ok=True)
    if not quiet:
        return subprocess.run(cmd, check=check)
    with open(log_path, "w", encoding="utf-8", errors="replace") as lf:
        res = subprocess.run(cmd, stdout=lf, stderr=subprocess.STDOUT, check=False)
    if check and res.returncode != 0:
        tail = ""
        try:
            lines = log_path.read_text(encoding="utf-8", errors="replace").splitlines()
            tail = "\n".join(lines[-8:])
        except Exception:
            pass
        raise RuntimeError(f"Command failed (exit {res.returncode}): {' '.join(map(str, cmd))}\nLog: {log_path}\n{tail}")
    return res

def probe_video_summary(src_video, work):
    """Return compact dict of duration, resolution, fps, hdr, dropped_frames."""
    info = {"duration": None, "resolution": None, "hdr": False, "dropped_gaps": 0}
    try:
        out = subprocess.check_output(
            ["ffprobe", "-v", "error", "-select_streams", "v:0",
             "-show_entries", "stream=width,height,color_transfer:format=duration",
             "-of", "json", str(src_video)],
            text=True, encoding="utf-8", errors="replace"
        )
        data = json.loads(out)
        dur = float((data.get("format") or {}).get("duration") or 0)
        info["duration"] = round(dur, 2)
        st = (data.get("streams") or [{}])[0]
        if st.get("width") and st.get("height"):
            info["resolution"] = f"{st['width']}x{st['height']}"
        ct = (st.get("color_transfer") or "").lower()
        info["hdr"] = ct in ("arib-std-b67", "smpte2084")
    except Exception:
        pass
    try:
        pts_out = subprocess.check_output(
            ["ffprobe", "-v", "error", "-select_streams", "v",
             "-show_entries", "frame=pts_time", "-of", "csv=p=0", str(src_video)],
            text=True, encoding="utf-8", errors="replace"
        )
        pts = [float(x) for x in pts_out.splitlines() if x.strip()]
        gaps = [round(b - a, 2) for a, b in zip(pts, pts[1:]) if b - a > 0.07]
        info["dropped_gaps"] = len(gaps)
    except Exception:
        pass
    return info

def write_compact_transcript(work):
    """Convert verbose Whisper a.json (30-80KB) into a token-lean transcript_compact.txt (~2-4KB)."""
    a_json = work / "a.json"
    out_txt = work / "transcript_compact.txt"
    if not a_json.exists():
        return None
    try:
        data = json.loads(a_json.read_text(encoding="utf-8", errors="replace"))
        segs = data.get("segments") or []
        lines = []
        for idx, s in enumerate(segs, 1):
            st = float(s.get("start", 0.0))
            en = float(s.get("end", 0.0))
            txt = (s.get("text") or "").strip()
            wc = len(s.get("words") or txt.split())
            lines.append(f"{idx:02d} [{st:05.2f}-{en:05.2f}] ({wc}w): {txt}")
        out_txt.write_text("\n".join(lines) + "\n", encoding="utf-8")
        return out_txt
    except Exception:
        return None

def run_prep_phase(work, src_video, args):
    """Phase 1 (Pre-Storyboard): Probe, denoise, transcribe, check hallucinations, export compact transcript. NO cutting/rendering."""
    logs = work / "logs"
    logs.mkdir(parents=True, exist_ok=True)
    quiet = args.quiet

    # 1. Load personal evolution context if present
    evolve_script = SCRIPTS_DIR / "45_evolve.py"
    if evolve_script.exists():
        run_logged([sys.executable, str(evolve_script), "context"], logs / "00_evolve.log", quiet=quiet, check=False)

    # 2. Video probe & scopes
    info = probe_video_summary(src_video, work)
    scopes_script = SCRIPTS_DIR / "25_scopes.py"
    scopes_status = "ok"
    if scopes_script.exists():
        res = run_logged([sys.executable, str(scopes_script), str(work)], logs / "01_scopes.log", quiet=quiet, check=False)
        try:
            sc_lines = (logs / "01_scopes.log").read_text(encoding="utf-8", errors="replace").strip().splitlines()
            if sc_lines:
                scopes_status = sc_lines[-1][:120]
        except Exception:
            pass

    # 3. Audio extract + mandatory denoise
    a_wav = work / "a.wav"
    if not a_wav.exists():
        run_logged(
            ["ffmpeg", "-v", "error", "-y", "-i", str(src_video), "-vn", "-ar", "16000", "-ac", "1", str(a_wav)],
            logs / "02_extract_audio.log", quiet=quiet, check=True
        )
    if args.denoise != "off":
        denoise_script = SCRIPTS_DIR / "02c_denoise.py"
        if denoise_script.exists():
            run_logged(
                [sys.executable, str(denoise_script), str(work), "--engine", args.denoise, "--strength", str(args.denoise_strength), "--model", args.denoise_model],
                logs / "03_denoise.log", quiet=quiet, check=False
            )

    # 4. Mandatory Whisper transcription + hallucination check
    transcribe_script = SCRIPTS_DIR / "01b_transcribe.py"
    if transcribe_script.exists():
        run_logged(
            [sys.executable, str(transcribe_script), str(work), "--model", args.model],
            logs / "04_transcribe.log", quiet=quiet, check=True
        )
    wcheck_script = SCRIPTS_DIR / "02a_whisper_check.py"
    whisper_status = "clean"
    if wcheck_script.exists():
        res = run_logged([sys.executable, str(wcheck_script), str(work)], logs / "05_whisper_check.log", quiet=quiet, check=False)
        if res.returncode != 0:
            fix_res = run_logged([sys.executable, str(wcheck_script), str(work), "--fix"], logs / "05_whisper_check_fix.log", quiet=quiet, check=False)
            if fix_res.returncode == 0:
                whisper_status = "fixed (auto --fix)"
            else:
                whisper_status = f"flagged (code {res.returncode}, --fix code {fix_res.returncode} — see logs/05_whisper_check_fix.log)"

    # 5. Compact transcript & duplicate detection (read-only)
    compact_path = write_compact_transcript(work)
    script_edit = SCRIPTS_DIR / "10_script_edit.py"
    if script_edit.exists():
        run_logged([sys.executable, str(script_edit), str(work), "show"], logs / "06_script_show.log", quiet=quiet, check=False)

    # Print single token-efficient summary
    print("=== REELFORGE PHASE 1 (PREP) SUMMARY ===")
    print(f"Workdir      : {work}")
    print(f"Video        : {info['resolution']} | {info['duration']}s | HDR={info['hdr']} | DroppedGaps={info['dropped_gaps']}")
    print(f"Scopes       : {scopes_status}")
    print(f"Whisper      : {args.model} | Check={whisper_status}")
    print(f"Transcript   : {compact_path} (use this instead of raw a.json)")
    print(f"Logs         : {logs}")
    if compact_path and compact_path.exists():
        print("--- COMPACT TRANSCRIPT ---")
        print(compact_path.read_text(encoding="utf-8", errors="replace").strip())
    print("=== GATE: PRESENT STORYBOARD & WAIT FOR USER APPROVAL BEFORE --phase build ===")

def run_build_phase(work, args):
    """Phase 2 (Post-Approval): Captions, cuts, zooms, headcrop, icons, hook, SFX, safe-check, render, master, QA, SRT, cover."""
    logs = work / "logs"
    logs.mkdir(parents=True, exist_ok=True)
    quiet = args.quiet

    steps = []
    def step(name, cmd, required=True):
        log_f = logs / f"build_{name}.log"
        try:
            res = run_logged(cmd, log_f, quiet=quiet, check=required)
            steps.append(f"[OK] {name}" if res.returncode == 0 else f"[WARN:{res.returncode}] {name}")
        except Exception as e:
            steps.append(f"[FAIL] {name}")
            print("\n".join(steps))
            raise e

    if (SCRIPTS_DIR / "01_cut_plan.py").exists() and not (work / "cut.json").exists():
        step("01_cut_plan", [sys.executable, str(SCRIPTS_DIR / "01_cut_plan.py"), str(work)])
    if (SCRIPTS_DIR / "02_captions.py").exists():
        step("02_captions", [sys.executable, str(SCRIPTS_DIR / "02_captions.py"), str(work)])
    if not getattr(args, "no_dedup", False) and (SCRIPTS_DIR / "01b_dedup.py").exists():
        step("01b_dedup", [sys.executable, str(SCRIPTS_DIR / "01b_dedup.py"), str(work), "--apply"], required=False)
    if not args.no_icons and (SCRIPTS_DIR / "47_icon_fetcher.py").exists():
        step("47_icons", [sys.executable, str(SCRIPTS_DIR / "47_icon_fetcher.py"), "extract", str(work)], required=False)
        if args.icons:
            names = [n.strip() for n in args.icons.split(",") if n.strip()]
            if names:
                step("47_icons_extra", [sys.executable, str(SCRIPTS_DIR / "47_icon_fetcher.py"), "batch", *names, "--work", str(work)], required=False)
    if args.hook and (SCRIPTS_DIR / "22_hook.py").exists():
        step("22_hook", [sys.executable, str(SCRIPTS_DIR / "22_hook.py"), "apply", str(work), args.hook, "--style", args.hook_style, "--bg", args.hook_bg, "--dur", "5.0"], required=False)
    if (SCRIPTS_DIR / "03_cut_zoom.py").exists():
        step("03_cut_zoom", [sys.executable, str(SCRIPTS_DIR / "03_cut_zoom.py"), str(work)])
    if (SCRIPTS_DIR / "36_motion_mapper.py").exists():
        step("36_motion_mapper", [sys.executable, str(SCRIPTS_DIR / "36_motion_mapper.py"), str(work), "--apply"], required=False)
    if (SCRIPTS_DIR / "05_sfx.py").exists():
        step("05_sfx", [sys.executable, str(SCRIPTS_DIR / "05_sfx.py"), str(work)], required=False)
    if (SCRIPTS_DIR / "08_safe_check.js").exists():
        step("08_safe_check", ["node", str(SCRIPTS_DIR / "08_safe_check.js"), str(work), "--shot"], required=False)
    if (SCRIPTS_DIR / "04_render_frames.js").exists():
        step("04_render", ["node", str(SCRIPTS_DIR / "04_render_frames.js"), str(work), "all"])
    if (SCRIPTS_DIR / "06_encode_master.py").exists():
        step("06_master", [sys.executable, str(SCRIPTS_DIR / "06_encode_master.py"), str(work)])
    final_master = work / "ad-master.mp4"
    if (SCRIPTS_DIR / "19_seam_check.py").exists() and final_master.exists():
        step("19_seam_check", [sys.executable, str(SCRIPTS_DIR / "19_seam_check.py"), "final", str(final_master), str(work)], required=False)
    if (SCRIPTS_DIR / "09_srt.py").exists():
        step("09_srt", [sys.executable, str(SCRIPTS_DIR / "09_srt.py"), str(work), "ad-master"], required=False)
    if (SCRIPTS_DIR / "28c_semantic_namer.py").exists() and final_master.exists():
        step("28c_semantic_namer", [sys.executable, str(SCRIPTS_DIR / "28c_semantic_namer.py"), str(work)], required=False)
    if args.cover and (SCRIPTS_DIR / "28_cover.py").exists() and final_master.exists():
        step("28_cover", [sys.executable, str(SCRIPTS_DIR / "28_cover.py"), str(work), args.cover, "--first", str(final_master)], required=False)
    if args.capcut and (SCRIPTS_DIR / "40_capcut.py").exists():
        step("40_capcut", [sys.executable, str(SCRIPTS_DIR / "40_capcut.py"), str(work)], required=False)
    if args.davinci and (SCRIPTS_DIR / "42_davinci_export.py").exists():
        step("42_davinci", [sys.executable, str(SCRIPTS_DIR / "42_davinci_export.py"), str(work)], required=False)

    print("=== REELFORGE PHASE 2 (BUILD) SUMMARY ===")
    for s in steps:
        print(f"  {s}")
    if final_master.exists():
        mb = round(final_master.stat().st_size / (1024 * 1024), 2)
        print(f"Master Video : {final_master} ({mb} MB)")
    cover_mp4 = work / "ad-master-cover.mp4"
    if cover_mp4.exists():
        mb = round(cover_mp4.stat().st_size / (1024 * 1024), 2)
        print(f"Cover Video  : {cover_mp4} ({mb} MB)")
    print(f"Logs         : {logs}")

def main():
    parser = argparse.ArgumentParser(
        description="ReelForge AI — Zero-Click AI Video & Reels Editor (Token-Optimized 2-Phase Pipeline)",
        formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("video", help="Path to raw talking-head video (MP4/MOV)")
    parser.add_argument("--work", default="workspace_reel", help="Workspace folder name (default: workspace_reel)")
    parser.add_argument("--phase", choices=["prep", "build", "full"], default="full", help="Pipeline phase: prep (pre-storyboard), build (post-approval), or full (default: full)")
    parser.add_argument("--quiet", action="store_true", help="Redirect verbose tool logs to <work>/logs/ and print a token-efficient summary")
    parser.add_argument("--model", choices=["large-v3", "large-v3-turbo", "medium", "small", "base"], default="large-v3-turbo", help="Whisper model tier (default: large-v3-turbo)")
    parser.add_argument("--denoise", choices=["auto", "dfn", "ffmpeg", "off"], default="auto", help="Smart AI/FFT noise reduction engine (default: auto)")
    parser.add_argument("--denoise-strength", type=float, default=0.85, help="Denoising strength 0.0 to 1.0 (default: 0.85)")
    parser.add_argument("--denoise-model", default="default", help="Optional DeepFilterNet model checkpoint name/path (default: embedded/cache)")
    parser.add_argument("--capcut", action="store_true", help="Also export as an editable CapCut project")
    parser.add_argument("--davinci", action="store_true", help="Also export as an editable DaVinci Resolve project and timeline")
    parser.add_argument("--hook", help="Viral text hook string for first 5.0s")
    parser.add_argument("--hook-style", choices=["card-white", "card-orange", "stacked-badge", "question-sticker", "chat-bubble"], default="card-orange", help="Visual style for text hook card (default: card-orange)")
    parser.add_argument("--hook-bg", choices=["orange", "white"], default="orange", help="Background color for text hook card (default: orange)")
    parser.add_argument("--platform", choices=["instagram", "tiktok", "youtube", "all"], default="all", help="Target platform (adjusts CTA and social handles)")
    parser.add_argument("--cover", help="Generate first-frame cover with headline: 'Line 1|*Colored Line 2*'")
    parser.add_argument("--no-icons", action="store_true", help="Disable automatic icon extraction into <work>/icons/")
    parser.add_argument("--no-dedup", action="store_true", help="Disable automatic speech deduplication (01b_dedup.py --apply)")
    parser.add_argument("--icons", help="Optional comma-separated extra tool/object names to fetch into <work>/icons/")
    
    args = parser.parse_args()
    if not args.quiet:
        banner()
    
    if not os.path.exists(args.video):
        print(f"❌ Input video not found: {args.video}")
        sys.exit(1)
        
    if not check_dependencies():
        print("Please resolve missing tools to proceed.")
        sys.exit(1)
        
    work, src_video = setup_workdir(args.video, args.work, platform_choice=args.platform, quiet=args.quiet)

    if args.phase == "prep":
        run_prep_phase(work, src_video, args)
        return
    if args.phase == "build":
        run_build_phase(work, args)
        return

    print(f"🚀 Processing: {args.video}")
    
    # Pipeline execution
    extract_audio(src_video, work)
    if args.denoise != "off":
        denoise_audio(work, strength=args.denoise_strength, engine=args.denoise, model=args.denoise_model)
    run_silence_cut(work)
    run_transcription(work, model_tier=args.model)
    generate_captions(work)
    if not args.no_icons:
        fetch_project_icons(work, extra_icons=args.icons)
    
    # Run viral text hook right after captions generation
    run_text_hook(work, hook_text=args.hook, style=args.hook_style, bg=args.hook_bg)
    
    apply_zooms_and_cuts(work)
    render_motion_frames(work)
    master_final_video(work)
    
    final_master = work / "ad-master.mp4"
    if args.cover:
        cover_script = SCRIPTS_DIR / "28_cover.py"
        if cover_script.exists():
            print("🖼️  Generating first-frame cover...")
            cmd_cover = [sys.executable, str(cover_script), str(work), args.cover, "--first", str(final_master)]
            try:
                subprocess.run(cmd_cover, check=False)
            except Exception as e:
                print(f"⚠️ Cover generation note: {e}")
                
    if args.capcut:
        export_capcut(work)
        
    if args.davinci:
        export_davinci(work)
        
    final_master = work / "ad-master.mp4"
    print("\n" + "="*70)
    print(f"🎉 Reel creation completed successfully!")
    print(f"📍 Master Video Ready: {final_master}")
    if args.capcut:
        print(f"📍 CapCut Draft Ready: {work / 'draft_content.json'}")
    if args.davinci:
        print(f"📍 DaVinci Resolve FCPXML Ready: {work / 'timeline.fcpxml'}")
        print(f"📍 DaVinci 1-Click Import Script: {work / 'import_to_davinci.py'}")
    print("="*70 + "\n")

if __name__ == "__main__":
    main()
