# -*- coding: utf-8 -*-
"""
🪝 محرك الهوك النصي الفيروسي للثواني الخمس الأولى — Islam AI ReelForge (v4.0)
يقوم بالتعرف التلقائي على المطلع الصوتي بأول 5 ثوانٍ وكتابة هوك نصي بنفس الحجم الكبير والموضع العلوي
المطابق تماماً للصور المرجعية (عرض 880-960px، خط 88-102px، موضع علوي y: 180-500px).

الأوامر:
  python 22_hook.py suggest <work>
      ← يقرأ تفريغ وِسبر (a.json / caps.json)، يكتشف ما قاله المتحدث بأول 5 ثوانٍ،
        ويصيغ 5 بدائل هوك كتابية فيروسية بنفس المعنى والمغزى الدقيق ولكن بصياغة خطافة.

  python 22_hook.py apply <work> "<الهوك>" [--style card-white|card-orange|stacked-badge|question-sticker|chat-bubble]
                                         [--bg orange|white] [--dur 5.0] [--sub "🚨 سطر ثاني"] [--kicker "سؤال..."]
                                         [--top-y 180]
      ← يثبت الهوك داخل theme.json وينسخ hook-card.js لمجلد الشغل.

  python 22_hook.py preview <work>
      ← يولّد ورقة معاينة hook_sheet.jpg (أربع لقطات: 0.0s، 1.5s، 4.5s، 5.2s).

  python 22_hook.py render_png <work> [--out text_hook.png]
      ← يولّد صورة كرت الهوك الشفافة بدقة 1080x1920 بألفا كاملة للإسقاط المباشر في دافنشي ريزولف وكاب كت.

  python 22_hook.py off <work>
      ← يعطّل الهوك ويحذفه من theme.json.
"""

import sys as _sys
import builtins as _bi

try:
    _sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    _sys.stderr.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass

_real_open = _bi.open
def _utf8_open(f, mode="r", *a, **k):
    if "b" not in mode:
        if "w" in mode or "a" in mode:
            k.setdefault("encoding", "utf-8")
        else:
            k.setdefault("encoding", "utf-8-sig")
    return _real_open(f, mode, *a, **k)
_bi.open = _utf8_open

import os
import re
import sys
import json
import shutil
import subprocess
import argparse
from pathlib import Path

SC = Path(__file__).resolve().parent
SKILL_DIR = SC.parent

HIND = str.maketrans("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹", "01234567890123456789")

def find_chrome():
    if os.environ.get("CHROME"):
        return os.environ.get("CHROME")
    cands = [
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
        os.path.expandvars(r"%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"),
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        "/usr/bin/google-chrome",
        "/usr/bin/chromium",
        "/usr/bin/chromium-browser"
    ]
    for c in cands:
        if c and os.path.isfile(c):
            return c
    return None

def extract_spoken_opening(work_dir, max_sec=5.0):
    """
    يستخرج الكلمات والجمل المنطوقة في أول 5 ثوانٍ من الفيديو.
    يقرأ من caps.json أو a.json.
    """
    work = Path(work_dir)
    spoken_words = []
    spoken_sentences = []

    caps_file = work / "caps.json"
    a_file = work / "a.json"

    if caps_file.exists():
        try:
            d = json.loads(caps_file.read_text(encoding="utf-8"))
            cards = d.get("cards", [])
            for c in cards:
                if c.get("s", 0) < max_sec:
                    for w in c.get("w", []):
                        if w.get("s", 0) < max_sec:
                            spoken_words.append(w.get("t", ""))
                    txt = " ".join(w.get("t", "") for w in c.get("w", []))
                    if txt:
                        spoken_sentences.append(txt)
        except Exception:
            pass

    if not spoken_words and a_file.exists():
        try:
            d = json.loads(a_file.read_text(encoding="utf-8"))
            segments = d.get("segments", [])
            for s in segments:
                if s.get("start", 0) < max_sec:
                    txt = s.get("text", "").strip()
                    if txt:
                        spoken_sentences.append(txt)
                    for w in s.get("words", []):
                        if w.get("start", 0) < max_sec:
                            spoken_words.append(w.get("word", "").strip())
        except Exception:
            pass

    full_opening = " ".join(spoken_sentences).strip()
    return full_opening, spoken_words

def generate_viral_hooks(spoken_text):
    """
    يحلل المطلع الصوتي ويولد 5 خيارات هوك فيروسية تطابق معنى كلامه بدقة وبنفس الأنماط.
    """
    t = spoken_text.translate(HIND).strip()
    
    # استخراج أي أرقام مذكورة
    nums = re.findall(r"\d+", t)
    first_num = nums[0] if nums else None

    # أطر صياغة الهوكات الفيروسية:
    # 1. نمط التحدي المباشر (مثل: أتحداك إذا ما حليت مشكلتك هذا الأسبوع)
    # 2. نمط الفضول والمفارقة (مثل: متابع أقنعني أعمل دورة الاحتراف مجاناً)
    # 3. نمط النتيجة السريعة والسر (مثل: الطريقة السرية لمضاعفة النتائج في 5 دقائق)
    # 4. نمط السؤال الاستفزازي (مثل: ليش أغلب الناس تفشل في بناء أنظمة الذكاء الاصطناعي؟)
    # 5. نمط إشعار الدردشة وإثبات النجاح (مثل: ما توقعت كل هذا التفاعل من أول فيديو)

    clean_snippet = re.sub(r"^(السلام عليكم|مرحبا|أهلا بكم|اليوم|في هذا الفيديو|راح أشرح|سأتحدث عن|حاب أقولكم)\s*", "", t)
    if len(clean_snippet.split()) > 10:
        clean_snippet = " ".join(clean_snippet.split()[:8])

    hooks = {
        "card-white": {
            "title": "البطاقة البيضاء النظيفة (النمط المعتمد - الصورة 2)",
            "style": "card-white",
            "bg": "white",
            "text": f"اتحداك اذا ما طبقت\n{clean_snippet or 'هذه الطريقة اليوم!'}",
            "rationale": "تحدي مباشر يشد الانتباه ويجبر المشاهد على التوقف ومتابعة الشرح حتى النهاية."
        },
        "card-orange": {
            "title": "بطاقة براند إسلام البرتقالية (عالية الطاقة)",
            "style": "card-orange",
            "bg": "orange",
            "text": f"السر اللي يغير كل شغلك:\n*{clean_snippet or 'أنظمة الذكاء الاصطناعي'}*",
            "rationale": "لون براند إسلام آي النابض (#F97316) مع إبراز الفائدة المحورية."
        },
        "stacked-badge": {
            "title": "الشريطان المتراكبان (الصورة 1)",
            "style": "stacked-badge",
            "bg": "orange",
            "text": clean_snippet or "متابع اقنعني اشرح",
            "sub": "🚨 " + (f"السر كامل في {first_num or '5'} دقائق" if first_num else "الدليل العملي مجاناً"),
            "rationale": "شريط أصفر/برتقالي عريض + شريط أسود مع إيموجي تنبيه مطابق تماماً للصورة 1."
        },
        "question-sticker": {
            "title": "استيكر سؤال إنستغرام ستوري",
            "style": "question-sticker",
            "bg": "white",
            "kicker": "سؤال عن الذكاء الاصطناعي",
            "text": f"كيف تقدر تطبق {clean_snippet or 'هذا النظام'} في دقائق؟",
            "rationale": "تنسيق مألوف لمستخدمي إنستغرام وتيك توك يرفع التفاعل الذهني."
        },
        "chat-bubble": {
            "title": "فقاعة رسائل إنستغرام DM",
            "style": "chat-bubble",
            "bg": "white",
            "text": f"إسلام النظام اللي شرحته غيّر كل النتائج 🔥",
            "reply": "الحمد لله",
            "rationale": "دليل اجتماعي يثير الفضول الفوري لمعرفة ما هو هذا النظام."
        }
    }
    return hooks

def cmd_suggest(work_dir):
    work = Path(work_dir).resolve()
    if not work.exists():
        sys.exit(f"❌ المجلد غير موجود: {work}")

    opening, words = extract_spoken_opening(work)
    print("\n" + "="*70)
    print("🎙️ المطلع الصوتي الذي تم التعرف عليه بأول 5 ثوانٍ:")
    if opening:
        print(f"   «{opening}»")
    else:
        print("   (لم يتم العثور على كلام صريح بأول 5 ثوانٍ، سيتم اقتراح صيغ عامة قوية)")
    print("="*70)

    hooks = generate_viral_hooks(opening or "تطبيق ذكاء اصطناعي")
    print("\n🔥 خيارات الهوك النصي الفيروسي المقترحة (بنفس الحجم الكبير والموضع العلوي):\n")

    for k, h in hooks.items():
        print(f"📌 [{h['style'].upper()}] — {h['title']}")
        print(f"   النص الرئيسي: {h['text']}")
        if "sub" in h:
            print(f"   الشريط السفلي: {h['sub']}")
        if "kicker" in h:
            print(f"   الرأس: {h['kicker']}")
        print(f"   الأبعاد: عرض 880-960px | خط 88-102px | الموضع: أعلى الشاشة y: 180px")
        print(f"   السبب: {h['rationale']}")
        print(f"   أمر التطبيق: python scripts/22_hook.py apply \"{work}\" \"{h['text']}\" --style {h['style']} --bg {h['bg']}" + (f" --sub \"{h['sub']}\"" if "sub" in h else "") + "\n")

def cmd_apply(work_dir, text, style="card-white", bg="white", dur=5.0, sub="", kicker="", reply="الحمد لله", top_y=180):
    work = Path(work_dir).resolve()
    work.mkdir(parents=True, exist_ok=True)
    theme_file = work / "theme.json"

    th = {}
    if theme_file.exists():
        try:
            th = json.loads(theme_file.read_text(encoding="utf-8"))
        except Exception:
            th = {}

    hook_cfg = {
        "text": text,
        "style": style,
        "bg": bg,
        "dur": float(dur),
        "from": 0.0,
        "pos": "top",
        "topY": int(top_y),
        "subText": sub,
        "kicker": kicker,
        "replyText": reply
    }

    th["hook"] = hook_cfg
    theme_file.write_text(json.dumps(th, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"✅ تم حفظ الهوك النصي في {theme_file}:")
    print(f"   - النص: «{text}»")
    print(f"   - النمط: {style}")
    print(f"   - الخلفية: {bg}")
    print(f"   - الحجم: خط ضخم 88-102px، كرت عريض 880-960px")
    print(f"   - الموضع: أعلى الشاشة y: {top_y}px فوق الرأس والعينين")
    print(f"   - المدة: {dur} ثوانٍ (0.0s - {dur}s)")

    # التأكد من نسخ hook-card.js لمجلد الشغل
    src_hc = SC / "hook-card.js"
    dst_hc = work / "hook-card.js"
    if src_hc.exists():
        shutil.copy2(src_hc, dst_hc)
        print(f"📁 تم تحديث {dst_hc}")

    # حقن hook-card.js في compose.html إن وجد
    compose_file = work / "compose.html"
    if compose_file.exists():
        content = compose_file.read_text(encoding="utf-8")
        if "hook-card.js" not in content:
            content = content.replace("</body>", '<script src="hook-card.js"></script>\n</body>')
            compose_file.write_text(content, encoding="utf-8")
            print("🔗 تم ربط hook-card.js بملف compose.html")

def cmd_render_png(work_dir, out_name="text_hook.png"):
    """
    يولّد صورة PNG شفافة 1080x1920 للهوك لاستخدامها في DaVinci Resolve وكاب كت.
    """
    work = Path(work_dir).resolve()
    theme_file = work / "theme.json"
    if not theme_file.exists():
        sys.exit(f"❌ لم يتم العثور على {theme_file}")

    th = json.loads(theme_file.read_text(encoding="utf-8"))
    hook = th.get("hook")
    if not hook:
        sys.exit("❌ theme.json لا يحتوي على إعداد 'hook'")

    chrome = find_chrome()
    if not chrome:
        sys.exit("❌ لم يتم العثور على متصفح Chrome لتوليد صورة الهوك الشفافة")

    # إنشاء صفحة HTML شفافة مستقلة للرسم
    hook_card_src = SC / "hook-card.js"
    if not hook_card_src.exists():
        hook_card_src = work / "hook-card.js"

    hc_code = hook_card_src.read_text(encoding="utf-8")
    font = th.get("font", "Readex Pro")

    html_content = f"""<!doctype html>
<html dir="rtl">
<head>
<meta charset="utf-8">
<style>
@import url('https://fonts.googleapis.com/css2?family={font.replace(" ", "+")}:wght@700;800;900&display=swap');
* {{ margin: 0; padding: 0; box-sizing: border-box; }}
html, body {{
  width: 1080px;
  height: 1920px;
  background: transparent !important;
  overflow: hidden;
}}
canvas {{
  width: 1080px;
  height: 1920px;
  background: transparent !important;
}}
</style>
</head>
<body>
<canvas id="cv" width="1080" height="1920"></canvas>
<script>
{hc_code}
const hookData = {json.dumps(hook, ensure_ascii=False)};
const themeData = {json.dumps(th, ensure_ascii=False)};
window.HookCard.setup(hookData, themeData);
// رسم الهوك في وضع الثبات الكامل (t = 2.0s) مباشرة
window.HookCard.draw(2.0);
window.__HOOK_READY = true;
</script>
</body>
</html>
"""
    tmp_html = work / "hook_render.html"
    tmp_html.write_text(html_content, encoding="utf-8")

    out_png = work / out_name
    cmd = [
        chrome,
        "--headless=new",
        "--disable-gpu",
        "--hide-scrollbars",
        "--allow-file-access-from-files",
        "--default-background-color=00000000",
        "--virtual-time-budget=2000",
        f"--screenshot={str(out_png)}",
        "--window-size=1080,1920",
        f"file:///{str(tmp_html).replace('\\\\', '/')}"
    ]

    print("🎨 جاري ريندر صورة الهوك الشفافة عالية الدقة...")
    try:
        subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=20)
    except Exception as e:
        print(f"⚠️ تحذير: انتهت مهلة تصدير الصورة بكروم ({e})")

    if tmp_html.exists():
        try:
            tmp_html.unlink()
        except Exception:
            pass

    if out_png.exists():
        print(f"✨ تم تصدير صورة الهوك الشفافة بنجاح -> {out_png} (1080x1920 Alpha PNG)")
        return str(out_png)
    else:
        sys.exit("❌ فشل تصدير صورة الهوك الشفافة")

def cmd_preview(work_dir):
    """
    يولّد ورقة معاينة بأربع لقطات: 0.0s، 1.5s، 4.5s، 5.2s
    """
    work = Path(work_dir).resolve()
    png = cmd_render_png(work, out_name="temp_hook_preview.png")

    src_video = None
    for cand in ["src_fixed.mov", "src.mov", "src.mp4", "ad-master.mp4", "ad-final.mp4"]:
        p = work / cand
        if p.exists():
            src_video = str(p)
            break

    if not src_video:
        print("ℹ️ لم يتم العثور على فيديو المصدر للمعاينة المركبة، تم تصدير صورة الهوك الشفافة فقط.")
        return

    # التقاط 4 فريمات ودمج الهوك فوقها
    times = [0.0, 1.5, 4.5, 5.2]
    tmp_dir = work / "hook_prev_tmp"
    tmp_dir.mkdir(exist_ok=True)
    frame_paths = []

    for idx, t in enumerate(times):
        fr_p = tmp_dir / f"frame_{idx}.jpg"
        if t < 5.0:
            # دمج الهوك الشفاف فوق الفيديو
            cmd = [
                "ffmpeg", "-v", "error", "-y",
                "-ss", str(t), "-i", src_video,
                "-i", png,
                "-filter_complex", "[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920[v];[v][1:v]overlay=0:0[out]",
                "-map", "[out]", "-frames:v", "1", "-q:v", "3",
                str(fr_p)
            ]
        else:
            # بعد انتهاء الهوك (ظهور الكابشن العادي)
            cmd = [
                "ffmpeg", "-v", "error", "-y",
                "-ss", str(t), "-i", src_video,
                "-vf", "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920",
                "-frames:v", "1", "-q:v", "3",
                str(fr_p)
            ]
        subprocess.run(cmd, check=True)
        frame_paths.append(str(fr_p))

    # دمج الفريمات الأربعة في ورقة واحدة hook_sheet.jpg (عرضية أو 2x2)
    sheet_p = work / "hook_sheet.jpg"
    cmd_sheet = [
        "ffmpeg", "-v", "error", "-y",
        "-i", frame_paths[0], "-i", frame_paths[1], "-i", frame_paths[2], "-i", frame_paths[3],
        "-filter_complex",
        "[0:v]scale=540:960[v0];[1:v]scale=540:960[v1];[2:v]scale=540:960[v2];[3:v]scale=540:960[v3];"
        "[v0][v1]hstack=inputs=2[top];[v2][v3]hstack=inputs=2[bottom];[top][bottom]vstack=inputs=2[sheet]",
        "-map", "[sheet]", "-q:v", "3",
        str(sheet_p)
    ]
    subprocess.run(cmd_sheet, check=True)
    shutil.rmtree(tmp_dir, ignore_errors=True)
    print(f"📸 تم توليد ورقة المعاينة الرباعية بنجاح -> {sheet_p}")

def cmd_off(work_dir):
    work = Path(work_dir).resolve()
    theme_file = work / "theme.json"
    if theme_file.exists():
        th = json.loads(theme_file.read_text(encoding="utf-8"))
        if "hook" in th:
            del th["hook"]
            theme_file.write_text(json.dumps(th, ensure_ascii=False, indent=2), encoding="utf-8")
            print(f"🗑️ تم حذف الهوك بنجاح من {theme_file}")

def main():
    parser = argparse.ArgumentParser(
        description="🪝 محرك الهوك النصي الفيروسي لريلات المنصات — Islam AI",
        formatter_class=argparse.RawDescriptionHelpFormatter
    )
    sub = parser.add_subparsers(dest="command", required=True, help="الأوامر المتاحة")

    # suggest
    p_sug = sub.add_parser("suggest", help="اكتشاف المطلع الصوتي بأول 5 ثوانٍ واقتراح 5 هوكات فيروسية")
    p_sug.add_argument("work", help="مجلد المشروع")

    # apply
    p_app = sub.add_parser("apply", help="تطبيق الهوك وحفظه داخل theme.json وتحديث hook-card.js")
    p_app.add_argument("work", help="مجلد المشروع")
    p_app.add_argument("text", help="نص الهوك الرئيسي")
    p_app.add_argument("--style", choices=["card-white", "card-orange", "stacked-badge", "question-sticker", "chat-bubble"], default="card-white", help="النمط البصري (الافتراضي: card-white)")
    p_app.add_argument("--bg", choices=["orange", "white"], default="white", help="لون خلفية الكرت (الافتراضي: white)")
    p_app.add_argument("--dur", type=float, default=5.0, help="مدة ظهور الهوك بالثواني (الافتراضي: 5.0 ثوانٍ)")
    p_app.add_argument("--sub", default="", help="نص الشريط السفلي (خاص بـ stacked-badge)")
    p_app.add_argument("--kicker", default="", help="نص الرأس الفرعي (خاص بـ question-sticker)")
    p_app.add_argument("--reply", default="الحمد لله", help="نص الرد (خاص بـ chat-bubble)")
    p_app.add_argument("--top-y", type=int, default=180, help="الموضع الرأسي للحد العلوي بالبكسل (الافتراضي: 180)")

    # preview
    p_prev = sub.add_parser("preview", help="توليد ورقة المعاينة hook_sheet.jpg بأربع لقطات")
    p_prev.add_argument("work", help="مجلد المشروع")

    # render_png
    p_png = sub.add_parser("render_png", help="تصدير كرت الهوك الشفاف كصورة PNG بدقة 1080x1920 بألفا كاملة")
    p_png.add_argument("work", help="مجلد المشروع")
    p_png.add_argument("--out", default="text_hook.png", help="اسم ملف المخرج")

    # off
    p_off = sub.add_parser("off", help="تعطيل وإزالة الهوك من theme.json")
    p_off.add_argument("work", help="مجلد المشروع")

    args = parser.parse_args()

    if args.command == "suggest":
        cmd_suggest(args.work)
    elif args.command == "apply":
        cmd_apply(args.work, args.text, style=args.style, bg=args.bg, dur=args.dur, sub=args.sub, kicker=args.kicker, reply=args.reply, top_y=args.top_y)
    elif args.command == "preview":
        cmd_preview(args.work)
    elif args.command == "render_png":
        cmd_render_png(args.work, out_name=args.out)
    elif args.command == "off":
        cmd_off(args.work)

if __name__ == "__main__":
    main()
