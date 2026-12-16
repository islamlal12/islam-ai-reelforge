# -*- coding: utf-8 -*-
"""خطة القص: يقيس السكتات بالصوت ويطلع مقاطع الكلام.  الاستخدام: python3 01_cut_plan.py <workdir>"""
# ── توافق ويندوز/UTF-8 (مضاف) ─────────────────────────────────────
import sys as _sys, builtins as _bi
try:
    _sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    _sys.stderr.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass
_real_open = _bi.open
def _utf8_open(f, mode="r", *a, **k):
    if "b" not in mode:
        k.setdefault("encoding", "utf-8")
    return _real_open(f, mode, *a, **k)
_bi.open = _utf8_open
# ──────────────────────────────────────────────────────────────────
import subprocess, re, json, sys, os, argparse
ap = argparse.ArgumentParser(description="خطة القص: يقيس السكتات بالصوت ويطلع مقاطع الكلام.")
ap.add_argument("workdir", help="مجلد العمل")
ap.add_argument("--keep-orphans", action="store_true", help="الإبقاء على المقاطع التي لا تحتوي كلمات في a.json")
_args = ap.parse_args()
W = os.path.abspath(_args.workdir); SRC = os.path.join(W, "src.mov")
KEEP_ORPHANS = _args.keep_orphans
NOISE, MIND, PAD, MERGE = "-32dB", 0.35, 0.13, 0.20
LEAD_PAD = 0.07   # هامش أمان قبل أول كلمة منطوقة (0.05-0.08ث) — يقص سكتة البداية دائماً
TAIL = 0.7   # سكتة بآخر الفيديو بعد آخر كلمة (الصوت ما ينقص فجأة) — يمسك آخر فريم ويسكت


def _first_word_start(workdir):
    """يرجّع توقيت أول كلمة منطوقة من a.json (إن وُجد) لقصّ سكتة البداية بدقة."""
    apath = os.path.join(workdir, "a.json")
    if not os.path.exists(apath):
        return None
    try:
        tr = json.load(open(apath))
    except Exception:
        return None
    for seg in tr.get("segments", []):
        for w in seg.get("words", []):
            if str(w.get("word", "")).strip() and w.get("start") is not None:
                return float(w["start"])
        if str(seg.get("text", "")).strip() and seg.get("start") is not None:
            return float(seg["start"])
    return None

def _word_midpoints(workdir):
    """يرجّع قائمة نقاط منتصف كل كلمة منطوقة في a.json (إن وُجد)."""
    apath = os.path.join(workdir, "a.json")
    if not os.path.exists(apath):
        return None
    try:
        tr = json.load(open(apath))
    except Exception:
        return None
    mids = []
    for seg in tr.get("segments", []):
        words = seg.get("words", [])
        if words:
            for w in words:
                if str(w.get("word", "")).strip() and w.get("start") is not None and w.get("end") is not None:
                    mids.append((float(w["start"]) + float(w["end"])) / 2.0)
        elif str(seg.get("text", "")).strip() and seg.get("start") is not None and seg.get("end") is not None:
            mids.append((float(seg["start"]) + float(seg["end"])) / 2.0)
    return mids

dur = float(subprocess.run(["ffprobe","-v","error","-show_entries","format=duration",
    "-of","csv=p=0", SRC], capture_output=True, text=True).stdout.strip())
out = subprocess.run(["ffmpeg","-hide_banner","-nostats","-i",SRC,"-af",
    f"silencedetect=noise={NOISE}:d={MIND}","-f","null","-"], capture_output=True, text=True).stderr

sil=[]; s=None
for m in re.finditer(r"silence_(start|end): ([0-9.]+)", out):
    k,v = m.group(1), float(m.group(2))
    if k=="start": s=v
    else:
        sil.append(((0.0 if s is None else s), v)); s=None
if s is not None: sil.append((s,dur))

keep=[]; cur=0.0
for a,b in sil:
    if a-cur>0.01: keep.append([cur,a])
    cur=b
if dur-cur>0.01: keep.append([cur,dur])
keep=[[max(0,a-PAD),min(dur,b+PAD)] for a,b in keep]
m=[]
for seg in keep:
    if m and seg[0]-m[-1][1]<MERGE: m[-1][1]=seg[1]
    else: m.append(seg)
m=[x for x in m if x[1]-x[0]>=0.30]
first_word = _first_word_start(W)
if first_word is not None and m:
    anchor = max(0.0, first_word - LEAD_PAD)
    trimmed = []
    for a, b in m:
        if b <= anchor + 0.02:
            continue
        if not trimmed and a < anchor:
            a = anchor
        trimmed.append([a, b])
    if trimmed:
        m = trimmed
    lead_sil = first_word - m[0][0]
    print(f"✂️ قصّ سكتة البداية: أول كلمة عند {first_word:.2f}s ← بداية القص {m[0][0]:.2f}s (هامش {lead_sil:.2f}s)")
    if lead_sil > 0.25:
        print(f"⚠️ تحذير: سكتة البداية ({lead_sil:.2f}s) تتجاوز 0.25s!")
if not KEEP_ORPHANS:
    word_mids = _word_midpoints(W)
    if word_mids:
        kept_m = []
        for a, b in m:
            if any((a - 0.08) <= mid <= (b + 0.08) for mid in word_mids):
                kept_m.append([a, b])
            else:
                print(f"🧹 حذف مقطع يتيم (بدون كلمات في a.json): {a:.2f} -> {b:.2f} ({b-a:.2f}s)")
        m = kept_m
tot=sum(b-a for a,b in m)
json.dump({"keep":m,"total":tot,"src_dur":dur,"tail":TAIL}, open(os.path.join(W,"cut.json"),"w"), indent=1)
print(f"مقاطع={len(m)}  الباقي={tot:.2f}s  انشال={dur-tot:.2f}s ({(dur-tot)/dur*100:.0f}%)")
for a,b in m: print(f"  {a:7.2f} -> {b:7.2f}  ({b-a:5.2f}s)")
