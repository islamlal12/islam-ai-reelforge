"""Vlog & Screen-Recording Forge: token-efficient 9:16 builder with smart speech gate."""
import argparse
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

FORGE_DIR = Path(__file__).resolve().parents[2] / "ai-video-forge" / "scripts"
FONT_AR_FALLBACK = r"C:\Windows\Fonts\arialbd.ttf"
BLUE, ORANGE = "#0C68E9", "#F97316"


def run(cmd, check=True, capture=True):
    return subprocess.run(cmd, check=check, text=True, capture_output=capture, encoding="utf-8", errors="replace")


def pick_workdir(video_path: Path, req_work: str | None) -> Path:
    slug = re.sub(r"[^a-zA-Z0-9_-]+", "_", video_path.parent.name).strip("_") or "vlog"
    cand = Path(req_work) if req_work else video_path.parent.parent / f"_work_{slug}"
    cand.mkdir(parents=True, exist_ok=True)
    free_gb = shutil.disk_usage(cand).free / (1024 ** 3)
    if free_gb < 1.0:
        cand = Path.home() / "work" / slug
        cand.mkdir(parents=True, exist_ok=True)
    return cand


def probe_video(src: Path) -> dict:
    p = run(["ffprobe", "-v", "error", "-show_entries", "format=duration:stream=codec_type,width,height",
             "-of", "json", str(src)])
    data = json.loads(p.stdout)
    v = next((s for s in data.get("streams", []) if s.get("codec_type") == "video"), {})
    has_audio = any(s.get("codec_type") == "audio" for s in data.get("streams", []))
    return {"duration": float(data["format"]["duration"]), "w": int(v.get("width", 1920)),
            "h": int(v.get("height", 1080)), "has_audio": has_audio}


def detect_audio_and_freeze(src: Path, has_audio: bool) -> dict:
    mean_db, freezes = -91.0, []
    if has_audio:
        p = run(["ffmpeg", "-v", "info", "-i", str(src), "-af", "volumedetect", "-f", "null", "-"], check=False)
        m = re.search(r"mean_volume:\s*(-?\d+(?:\.\d+)?)\s*dB", p.stderr)
        if m:
            mean_db = float(m.group(1))
    fp = run(["ffmpeg", "-v", "info", "-i", str(src), "-vf", "freezedetect=n=-60dB:d=1.2", "-f", "null", "-"], check=False)
    starts = re.findall(r"freeze_start:\s*(\d+(?:\.\d+)?)", fp.stderr)
    ends = re.findall(r"freeze_end:\s*(\d+(?:\.\d+)?)", fp.stderr)
    for s, e in zip(starts, ends):
        freezes.append([round(float(s), 2), round(float(e), 2)])
    return {"mean_db": mean_db, "freezes": freezes}


def run_smart_whisper(src: Path, work: Path) -> tuple[bool, str]:
    wav = work / "a.wav"
    run(["ffmpeg", "-y", "-v", "error", "-i", str(src), "-vn", "-ac", "1", "-ar", "16000", str(wav)])
    denoise, transcribe, chk = FORGE_DIR / "02c_denoise.py", FORGE_DIR / "01b_transcribe.py", FORGE_DIR / "02a_whisper_check.py"
    if denoise.exists():
        run([sys.executable, str(denoise), str(work)], check=False)
    if transcribe.exists():
        run([sys.executable, str(transcribe), str(work)], check=False)
    compact = work / "transcript_compact.txt"
    if not compact.exists():
        return False, ""
    text = compact.read_text(encoding="utf-8", errors="replace").strip()
    if chk.exists():
        r = run([sys.executable, str(chk), str(work)], check=False)
        if r.returncode == 3 and len(text.splitlines()) <= 2:
            return False, "hallucination_only"
    return bool(text), str(compact)


def phase_prep(video_path: Path, req_work: str | None):
    work = pick_workdir(video_path, req_work)
    src = work / "src.mp4"
    if not src.exists() or src.stat().st_size != video_path.stat().st_size:
        shutil.copy2(video_path, src)
    info = probe_video(src)
    sig = detect_audio_and_freeze(src, info["has_audio"])
    step = max(1, int(info["duration"] // 8))
    run(["ffmpeg", "-y", "-v", "error", "-i", str(src), "-vf", f"fps=1/{step},scale=480:-1,tile=4x2",
         "-frames:v", "1", str(work / "sheet.jpg")])

    speech, compact_path = False, ""
    if info["has_audio"] and sig["mean_db"] > -38.0:
        speech, compact_path = run_smart_whisper(src, work)

    notes_path = video_path.parent / "notes.md"
    notes = notes_path.read_text(encoding="utf-8", errors="replace").strip() if notes_path.exists() else ""
    meta = {"work": str(work), "source": str(video_path), "info": info, "signals": sig,
            "speech": speech, "transcript": compact_path}
    (work / "prep_meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")

    print("=== VLOG PREP SUMMARY ===")
    print(f"Workdir   : {work}")
    print(f"Video     : {info['w']}x{info['h']} | {info['duration']:.2f}s | Audio={sig['mean_db']}dB")
    print(f"Freezes   : {sig['freezes'] or 'None'}")
    print(f"Speech    : {'YES -> ' + compact_path if speech else 'NO (silent / hallucination skipped)'}")
    print(f"Sheet     : {work / 'sheet.jpg'}")
    if notes:
        print(f"Notes     : {notes[:240].replace(chr(10), ' ')}")


def render_card_pil(path: Path, lines: list[str], size: int, bg_hex: str, w: int, pad: int):
    from PIL import Image, ImageDraw, ImageFont
    import arabic_reshaper
    from bidi.algorithm import get_display
    bg = tuple(int(bg_hex.lstrip("#")[i:i + 2], 16) for i in (0, 2, 4))
    f = ImageFont.truetype(FONT_AR_FALLBACK, size)
    lh = int(size * 1.45)
    h = lh * len(lines) + pad * 2
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, w - 1, h - 1], 40, fill=bg + (255,))
    for i, l in enumerate(lines):
        s = get_display(arabic_reshaper.reshape(l))
        tw = d.textlength(s, font=f)
        d.text(((w - tw) / 2, pad + i * lh), s, font=f, fill=(255, 255, 255))
    im.save(path)


def render_cards(work: Path, plan: dict) -> dict:
    specs = {
        "hook": (plan["hook"], 78, BLUE, 980, 32),
        "cta_ig": (plan["cta_ig"], 54, BLUE, 980, 28),
        "cta_tt": (plan["cta_tt"], 50, BLUE, 980, 28),
        "h_ig": (["@your.account"], 44, ORANGE, 620, 18),
        "h_tt": (["@your.account"], 44, ORANGE, 620, 18),
    }
    for i, c in enumerate(plan.get("captions", [])):
        specs[f"cap_{i}"] = (c["lines"], 54, ORANGE, 900, 24)
    paths = {}
    for k, (lines, sz, bg, w, pad) in specs.items():
        out = work / f"{k}.png"
        render_card_pil(out, lines, sz, bg, w, pad)
        paths[k] = out
    return paths


def build_sfx(work: Path, dur: float, events: list[tuple[float, str]], keep_audio: bool, src: Path, cuts: list):
    srcs = {
        "whoosh": "anoisesrc=d=0.45:c=pink:a=0.45,highpass=f=400,lowpass=f=5000,afade=t=in:d=0.18,afade=t=out:st=0.18:d=0.27",
        "pop": "sine=f=900:d=0.12,afade=t=out:st=0.02:d=0.1,volume=0.55",
        "ding": "sine=f=1760:d=0.65,afade=t=out:st=0.05:d=0.6,volume=0.45",
    }
    inputs, fl = [], []
    for i, (t, kind) in enumerate(events):
        inputs += ["-f", "lavfi", "-i", srcs.get(kind, srcs["pop"])]
        vol = "0.4" if keep_audio else "1.0"
        fl.append(f"[{i}:a]adelay={int(t * 1000)}|{int(t * 1000)},volume={vol}[s{i}]")
    sfx_mix = "".join(f"[s{i}]" for i in range(len(events)))
    sfx_chain = f"{sfx_mix}amix=inputs={len(events)}:normalize=0,apad=whole_dur={dur:.2f},atrim=0:{dur:.2f}[sfx]"

    if keep_audio:
        a_src = work / ("a_clean.wav" if (work / "a_clean.wav").exists() else "src.mp4")
        idx = len(events)
        inputs += ["-i", str(a_src)]
        asegs = "".join(f"[{idx}:a]atrim={s}:{e},asetpts=PTS-STARTPTS[a{j}];" for j, (s, e) in enumerate(cuts))
        aconc = "".join(f"[a{j}]" for j in range(len(cuts)))
        fl.append(sfx_chain)
        fl.append(f"{asegs}{aconc}concat=n={len(cuts)}:v=0:a=1[sp];[sp][sfx]amix=inputs=2:normalize=0,loudnorm=I=-16:TP=-1.5[a]")
    else:
        fl.append(sfx_chain.replace("[sfx]", ",loudnorm=I=-16:TP=-1.5[a]"))

    out_wav = work / "mix.wav"
    run(["ffmpeg", "-y", "-v", "error", *inputs, "-filter_complex", ";".join(fl), "-map", "[a]", str(out_wav)])
    return out_wav


def phase_build(video_path: Path, plan_path: Path, req_work: str | None):
    work = pick_workdir(video_path, req_work)
    plan = json.loads(plan_path.read_text(encoding="utf-8"))
    src = work / "src.mp4"
    cuts = plan["cuts"]
    dur = sum(e - s for s, e in cuts)
    cards = render_cards(work, plan)

    events = [(0.1, "whoosh")] + [(c["start"], "pop") for c in plan.get("captions", [])] + [(max(0.5, dur - 4.0), "whoosh"), (max(0.8, dur - 3.7), "ding")]
    audio_wav = build_sfx(work, dur, events, bool(plan.get("keep_audio", False)), src, cuts)

    # Video trim + zero-crop 9:16 blurred background
    v_trims = [f"[0:v]trim={s}:{e},setpts=PTS-STARTPTS[v{i}]" for i, (s, e) in enumerate(cuts)]
    v_conc = "".join(f"[v{i}]" for i in range(len(cuts))) + f"concat=n={len(cuts)}:v=1:a=0[v]"
    base_graph = (f"{';'.join(v_trims)};{v_conc};[v]split=2[bg][fg];"
                  "[bg]scale=-2:1920,crop=1080:1920,boxblur=30:5,eq=brightness=-0.25[bgb];"
                  "[fg]scale=1080:-2[fgs];[bgb][fgs]overlay=0:(H-h)/2[base]")

    platforms = [("instagram", "cta_ig", "h_ig")]
    if plan.get("cta_tt"):
        platforms.append(("tiktok", "cta_tt", "h_tt"))

    outputs = []
    for tag, cta_k, hd_k in platforms:
        ins = ["-i", str(src), "-i", str(cards["hook"])]
        ov = [f"[1:v]format=rgba[hk];[base][hk]overlay=50:140:enable='between(t,0,{dur:.2f})'[o0]"]
        idx, prev = 2, "o0"
        for i, c in enumerate(plan.get("captions", [])):
            ins += ["-i", str(cards[f"cap_{i}"])]
            ov.append(f"[{idx}:v]format=rgba[c{i}];[{prev}][c{i}]overlay=90:1340:enable='between(t,{c['start']},{c['end']})'[oc{i}]")
            prev = f"oc{i}"
            idx += 1
        cta_t = max(0.5, dur - 4.0)
        ins += ["-i", str(cards[cta_k]), "-i", str(cards[hd_k]), "-i", str(audio_wav)]
        ov.append(f"[{idx}:v]format=rgba[cta];[{idx+1}:v]format=rgba[hd];"
                  f"[{prev}][cta]overlay=50:1290:enable='between(t,{cta_t:.2f},{dur:.2f})'[oct];"
                  f"[oct][hd]overlay=230:1600:enable='between(t,{cta_t+0.3:.2f},{dur:.2f})'[vo]")

        out_mp4 = work / f"final_{tag}.mp4"
        run(["ffmpeg", "-y", "-v", "error", *ins, "-filter_complex", base_graph + ";" + ";".join(ov),
             "-map", "[vo]", "-map", f"{idx+2}:a", "-t", f"{dur - 0.1:.2f}", "-r", "30",
             "-c:v", "libx264", "-crf", "20", "-preset", "medium", "-pix_fmt", "yuv420p",
             "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", str(out_mp4)])
        dest = video_path.parent / f"{video_path.stem}_{tag}.mp4"
        shutil.copy2(out_mp4, dest)
        outputs.append(str(dest))

    # Single combined verification frame
    t_chk = max(1.0, dur - 2.0)
    run(["ffmpeg", "-y", "-v", "error", "-ss", f"{t_chk:.2f}", "-i", str(work / "final_instagram.mp4"), "-frames:v", "1", str(work / "c1.jpg")])
    if len(outputs) > 1:
        run(["ffmpeg", "-y", "-v", "error", "-ss", f"{t_chk:.2f}", "-i", str(work / "final_tiktok.mp4"), "-frames:v", "1", str(work / "c2.jpg")])
        run(["ffmpeg", "-y", "-v", "error", "-i", str(work / "c1.jpg"), "-i", str(work / "c2.jpg"),
             "-filter_complex", "[0][1]hstack,scale=1080:-2", str(work / "chk.jpg")])
    else:
        shutil.copy2(work / "c1.jpg", work / "chk.jpg")

    print("=== VLOG BUILD COMPLETE ===")
    print(f"CheckImg  : {work / 'chk.jpg'}")
    for o in outputs:
        print(f"Delivered : {o}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("video")
    ap.add_argument("--phase", choices=["prep", "build"], required=True)
    ap.add_argument("--work")
    ap.add_argument("--plan")
    args = ap.parse_args()
    vp = Path(args.video)
    if args.phase == "prep":
        phase_prep(vp, args.work)
    else:
        if not args.plan:
            sys.exit("--plan is required for --phase build")
        phase_build(vp, Path(args.plan), args.work)
